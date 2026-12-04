package ng.com.riseroom.app;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.ConsumeParams;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Google Play in-app purchases for TURBO Pay wallet top-ups.
 *
 * The page calls these methods through window.RiseroomBilling. The app never adds money
 * by itself: every purchase goes to the page, the page asks the Supabase function
 * "play-verify-purchase" to check it with Google and add the money, and only after that
 * succeeds does the page tell the app to finish (consume) the purchase. A purchase that
 * is never confirmed is refunded by Google automatically after 3 days, so nobody pays
 * for money they didn't get.
 */
final class PlayBilling implements PurchasesUpdatedListener {

    /** Wallet top-up packs. Create products with these exact IDs in Play Console. */
    static final List<String> PRODUCTS = Collections.unmodifiableList(java.util.Arrays.asList(
            "turbo_500", "turbo_1000", "turbo_2000", "turbo_5000"));

    private final Activity activity;
    private final WebView web;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Map<String, ProductDetails> details = new ConcurrentHashMap<>();
    private BillingClient client;
    private boolean connecting;

    PlayBilling(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
        client = BillingClient.newBuilder(activity)
                .setListener(this)
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .enableAutoServiceReconnection()
                .build();
        connect(null);
    }

    private void connect(Runnable then) {
        if (client.isReady()) {
            if (then != null) then.run();
            return;
        }
        if (connecting) {
            if (then != null) main.postDelayed(() -> connect(then), 600);
            return;
        }
        connecting = true;
        client.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(BillingResult result) {
                connecting = false;
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    if (then != null) main.post(then);
                } else if (then != null) {
                    main.post(() -> emit("error", err("Google Play isn't available on this phone right now.")));
                }
            }

            @Override
            public void onBillingServiceDisconnected() {
                connecting = false;
            }
        });
    }

    void destroy() {
        if (client != null) client.endConnection();
    }

    /** Called when the app comes back to the front: delivers any purchase not finished yet. */
    void resume() {
        connect(this::deliverUnfinished);
    }

    // ---------- Methods the page can call ----------

    /** Only riseroom.com.ng pages may use the bridge. */
    private boolean pageIsOurs() {
        final String[] url = new String[1];
        java.util.concurrent.CountDownLatch done = new java.util.concurrent.CountDownLatch(1);
        main.post(() -> {
            url[0] = web.getUrl();
            done.countDown();
        });
        try {
            done.await(1, java.util.concurrent.TimeUnit.SECONDS);
        } catch (InterruptedException ignored) {
        }
        if (url[0] == null) return false;
        android.net.Uri u = android.net.Uri.parse(url[0]);
        return "https".equals(u.getScheme()) && LocalSite.isOurHost(u.getHost());
    }

    @JavascriptInterface
    public boolean available() {
        return true;
    }

    /** Loads the packs with their prices in naira. Answers with a "products" event. */
    @JavascriptInterface
    public void products() {
        if (!pageIsOurs()) return;
        main.post(() -> connect(() -> {
            List<QueryProductDetailsParams.Product> list = new ArrayList<>();
            for (String id : PRODUCTS) {
                list.add(QueryProductDetailsParams.Product.newBuilder()
                        .setProductId(id)
                        .setProductType(BillingClient.ProductType.INAPP)
                        .build());
            }
            client.queryProductDetailsAsync(
                    QueryProductDetailsParams.newBuilder().setProductList(list).build(),
                    (result, found) -> {
                        JSONArray out = new JSONArray();
                        if (result.getResponseCode() == BillingClient.BillingResponseCode.OK && found != null) {
                            for (ProductDetails pd : found.getProductDetailsList()) {
                                details.put(pd.getProductId(), pd);
                                ProductDetails.OneTimePurchaseOfferDetails offer = pd.getOneTimePurchaseOfferDetails();
                                if (offer == null) continue;
                                try {
                                    out.put(new JSONObject()
                                            .put("id", pd.getProductId())
                                            .put("title", pd.getName())
                                            .put("price", offer.getFormattedPrice())
                                            .put("priceMicros", offer.getPriceAmountMicros())
                                            .put("currency", offer.getPriceCurrencyCode()));
                                } catch (Exception ignored) {
                                }
                            }
                        }
                        main.post(() -> emit("products", out.toString()));
                    });
        }));
    }

    /**
     * Opens Google Play's payment screen. accountId is the signed-in person's Supabase
     * user id: Google stores it with the purchase, and the server checks it matches.
     */
    @JavascriptInterface
    public void buy(String productId, String accountId) {
        if (!pageIsOurs()) return;
        main.post(() -> connect(() -> {
            ProductDetails pd = details.get(productId);
            if (pd == null) {
                emit("error", err("That pack isn't available. Close this and try again."));
                return;
            }
            BillingFlowParams.Builder b = BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(Collections.singletonList(
                            BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(pd).build()));
            if (accountId != null && !accountId.isEmpty()) b.setObfuscatedAccountId(accountId);
            BillingResult r = client.launchBillingFlow(activity, b.build());
            if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                emit("error", err("Google Play couldn't open the payment. Try again."));
            }
        }));
    }

    /** Finishes a purchase after the server has added the money. */
    @JavascriptInterface
    public void finish(String purchaseToken) {
        if (!pageIsOurs() || purchaseToken == null || purchaseToken.isEmpty()) return;
        main.post(() -> connect(() -> client.consumeAsync(
                ConsumeParams.newBuilder().setPurchaseToken(purchaseToken).build(),
                (result, token) -> main.post(() -> emit("finished",
                        "{\"token\":" + JSONObject.quote(token) + ",\"ok\":"
                                + (result.getResponseCode() == BillingClient.BillingResponseCode.OK) + "}")))));
    }

    /** Asks the app to send any purchase that was paid but not finished yet. */
    @JavascriptInterface
    public void restore() {
        if (!pageIsOurs()) return;
        main.post(() -> connect(this::deliverUnfinished));
    }

    // ---------- Google Play answers ----------

    @Override
    public void onPurchasesUpdated(BillingResult result, List<Purchase> purchases) {
        int code = result.getResponseCode();
        if (code == BillingClient.BillingResponseCode.OK && purchases != null) {
            for (Purchase p : purchases) deliver(p);
        } else if (code == BillingClient.BillingResponseCode.USER_CANCELED) {
            main.post(() -> emit("cancelled", "{}"));
        } else if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
            // An earlier purchase wasn't finished: send it again so the money gets added.
            main.post(this::deliverUnfinished);
        } else {
            main.post(() -> emit("error", err("The payment didn't go through. You have not been charged.")));
        }
    }

    private void deliverUnfinished() {
        client.queryPurchasesAsync(
                QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(),
                (result, list) -> {
                    if (result.getResponseCode() != BillingClient.BillingResponseCode.OK || list == null) return;
                    for (Purchase p : list) deliver(p);
                });
    }

    private void deliver(Purchase p) {
        if (p.getPurchaseState() == Purchase.PurchaseState.PENDING) {
            main.post(() -> emit("pending", "{}"));
            return;
        }
        if (p.getPurchaseState() != Purchase.PurchaseState.PURCHASED) return;
        try {
            JSONObject o = new JSONObject()
                    .put("token", p.getPurchaseToken())
                    .put("orderId", p.getOrderId() == null ? "" : p.getOrderId())
                    .put("products", new JSONArray(p.getProducts()));
            main.post(() -> emit("purchase", o.toString()));
        } catch (Exception ignored) {
        }
    }

    // ---------- Talking to the page ----------

    private void emit(String type, String json) {
        String js = "window.rrBillingEvent&&window.rrBillingEvent(" + JSONObject.quote(type) + "," + json + ")";
        web.evaluateJavascript(js, null);
    }

    private static String err(String message) {
        return "{\"message\":" + JSONObject.quote(message) + "}";
    }

}
