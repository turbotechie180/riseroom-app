package ng.com.riseroom.app;

import android.app.Activity;
import android.content.SharedPreferences;

import com.google.android.play.core.appupdate.AppUpdateInfo;
import com.google.android.play.core.appupdate.AppUpdateManager;
import com.google.android.play.core.appupdate.AppUpdateManagerFactory;
import com.google.android.play.core.appupdate.AppUpdateOptions;
import com.google.android.play.core.install.model.AppUpdateType;
import com.google.android.play.core.install.model.InstallStatus;
import com.google.android.play.core.install.model.UpdateAvailability;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;

/**
 * Google Play extras:
 * - Updates: because the site is packed inside the app, people must stay up to date.
 *   A new version downloads in the background and installs the next time the app opens.
 *   If a version is 3+ days old or marked important in Play Console (priority 3+),
 *   Google's full-screen update page is shown instead.
 * - Rating: after someone has opened the app 8 times over at least 5 days, Google's
 *   rating card is shown once (Google decides whether it actually appears). Asked again
 *   at most every 120 days.
 */
final class PlayExtras {

    private static final int UPDATE_REQUEST = 63;
    private final Activity activity;
    private final AppUpdateManager updates;
    private final SharedPreferences prefs;

    PlayExtras(Activity activity) {
        this.activity = activity;
        this.updates = AppUpdateManagerFactory.create(activity);
        this.prefs = activity.getSharedPreferences(PushService.PREFS, Activity.MODE_PRIVATE);
    }

    void onStart() {
        checkForUpdate();
        countOpen();
    }

    void onResume() {
        updates.getAppUpdateInfo().addOnSuccessListener(info -> {
            if (info.installStatus() == InstallStatus.DOWNLOADED) {
                updates.completeUpdate(); // restarts into the new version
            } else if (info.updateAvailability() == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS) {
                start(info, AppUpdateType.IMMEDIATE);
            }
        });
    }

    private void checkForUpdate() {
        updates.getAppUpdateInfo().addOnSuccessListener(info -> {
            if (info.updateAvailability() != UpdateAvailability.UPDATE_AVAILABLE) return;
            Integer stale = info.clientVersionStalenessDays();
            boolean urgent = info.updatePriority() >= 3 || (stale != null && stale >= 3);
            if (urgent && info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE)) {
                start(info, AppUpdateType.IMMEDIATE);
            } else if (info.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE)) {
                start(info, AppUpdateType.FLEXIBLE);
            }
        });
    }

    @SuppressWarnings("deprecation")
    private void start(AppUpdateInfo info, int type) {
        try {
            updates.startUpdateFlowForResult(info, activity, AppUpdateOptions.newBuilder(type).build(), UPDATE_REQUEST);
        } catch (Exception ignored) {
        }
    }

    private void countOpen() {
        long now = System.currentTimeMillis();
        long first = prefs.getLong("first_open", 0);
        if (first == 0) {
            first = now;
            prefs.edit().putLong("first_open", now).apply();
        }
        int opens = prefs.getInt("opens", 0) + 1;
        prefs.edit().putInt("opens", opens).apply();
        long lastAsk = prefs.getLong("review_asked", 0);
        long day = 24L * 60 * 60 * 1000;
        if (opens >= 8 && now - first >= 5 * day && now - lastAsk >= 120 * day) {
            prefs.edit().putLong("review_asked", now).apply();
            askForRating();
        }
    }

    private void askForRating() {
        ReviewManager rm = ReviewManagerFactory.create(activity);
        rm.requestReviewFlow().addOnCompleteListener(task -> {
            if (task.isSuccessful() && !activity.isFinishing()) {
                rm.launchReviewFlow(activity, task.getResult());
            }
        });
    }
}
