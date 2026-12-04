package ng.com.riseroom.app;

import android.animation.Animator;
import android.animation.AnimatorListenerAdapter;
import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.view.View;
import android.view.animation.DecelerateInterpolator;
import android.view.animation.PathInterpolator;

/**
 * The opening animation: the Riseroom arch draws in, the three bars rise one after
 * another (the last one gold), the wordmark slides up, then the whole screen fades
 * away as soon as the app is ready. Drawn in code, so it costs no download.
 */
final class IntroView extends View {

    private static final int BG = 0xFF081528;
    private final float dp;
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint text = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint small = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint brand = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint os = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path arch = new Path();
    private final RectF r = new RectF();
    private float t;              // 0..1 main animation
    private float glow;           // gold bar shimmer, loops
    private ValueAnimator main, shimmer;
    private boolean leaving;
    private Runnable whenGone;

    IntroView(Context c) {
        super(c);
        dp = c.getResources().getDisplayMetrics().density;
        setBackgroundColor(BG);
        text.setColor(0xFFF3F0E8);
        text.setTextAlign(Paint.Align.CENTER);
        text.setTextSize(30 * dp);
        text.setTypeface(Typeface.create("sans-serif", Typeface.BOLD));
        text.setLetterSpacing(-0.01f);
        small.setColor(0xFFA9B4C6);
        small.setTextAlign(Paint.Align.CENTER);
        small.setTextSize(13 * dp);
        brand.setColor(0xFFE2C06B);
        brand.setTextAlign(Paint.Align.CENTER);
        brand.setTextSize(12 * dp);
        brand.setLetterSpacing(0.32f);
        brand.setTypeface(Typeface.create("sans-serif", Typeface.BOLD_ITALIC));
        os.setColor(0xFF7D8BA3);
        os.setTextAlign(Paint.Align.CENTER);
        os.setTextSize(11 * dp);
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_YES);
        setContentDescription("Riseroom is opening");
    }

    void start() {
        main = ValueAnimator.ofFloat(0f, 1f);
        main.setDuration(1400);
        main.setInterpolator(new PathInterpolator(0.2f, 0.7f, 0.2f, 1f));
        main.addUpdateListener(a -> {
            t = (float) a.getAnimatedValue();
            invalidate();
        });
        main.start();
        shimmer = ValueAnimator.ofFloat(0f, 1f);
        shimmer.setDuration(1600);
        shimmer.setStartDelay(900);
        shimmer.setRepeatCount(ValueAnimator.INFINITE);
        shimmer.addUpdateListener(a -> {
            glow = (float) a.getAnimatedValue();
            invalidate();
        });
        shimmer.start();
    }

    /** Fades the intro away. Waits until the opening animation has played at least once. */
    void finish(Runnable done) {
        if (leaving) return;
        leaving = true;
        whenGone = done;
        long wait = main != null && main.isRunning() ? main.getDuration() - main.getCurrentPlayTime() : 0;
        postDelayed(() -> animate().alpha(0f).scaleX(1.04f).scaleY(1.04f).setDuration(380)
                .setInterpolator(new DecelerateInterpolator())
                .setListener(new AnimatorListenerAdapter() {
                    @Override
                    public void onAnimationEnd(Animator animation) {
                        if (shimmer != null) shimmer.cancel();
                        setVisibility(GONE);
                        if (whenGone != null) whenGone.run();
                    }
                }).start(), Math.max(0, wait) + 150);
    }

    private static float part(float t, float from, float to) {
        if (t <= from) return 0f;
        if (t >= to) return 1f;
        return (t - from) / (to - from);
    }

    @Override
    protected void onDraw(Canvas c) {
        super.onDraw(c);
        float cx = getWidth() / 2f;
        float cy = getHeight() / 2f - 40 * dp;
        float w = 120 * dp, h = 140 * dp;
        float left = cx - w / 2, top = cy - h / 2, bottom = cy + h / 2;

        // Arch: grows up from the base line.
        float a = part(t, 0f, 0.45f);
        if (a > 0) {
            float archTop = bottom - h * a;
            float rad = Math.min(w / 2, bottom - archTop);
            arch.reset();
            arch.moveTo(left, bottom);
            arch.lineTo(left, archTop + rad);
            r.set(left, archTop, left + w, archTop + rad * 2);
            arch.arcTo(r, 180, 180);
            arch.lineTo(left + w, bottom);
            arch.close();
            paint.setShader(new LinearGradient(0, top, 0, bottom, 0xFF5AA2FF, 0xFF2F6FDB, Shader.TileMode.CLAMP));
            paint.setAlpha((int) (255 * Math.min(1f, a * 1.4f)));
            c.drawPath(arch, paint);
            paint.setShader(null);
            paint.setAlpha(255);
        }

        // Three bars rise one after another.
        float barW = 22 * dp, gap = 12 * dp;
        float bx = cx - (barW * 3 + gap * 2) / 2;
        float base = bottom - 10 * dp;
        float[] heights = {34 * dp, 56 * dp, 84 * dp};
        int[] colors = {0xFFEEF2FB, 0xFFFFFFFF, 0xFFE2C06B};
        for (int i = 0; i < 3; i++) {
            float p = part(t, 0.3f + i * 0.12f, 0.62f + i * 0.12f);
            if (p <= 0) continue;
            float bh = heights[i] * p;
            r.set(bx + i * (barW + gap), base - bh, bx + i * (barW + gap) + barW, base);
            paint.setColor(colors[i]);
            c.drawRoundRect(r, 6 * dp, 6 * dp, paint);
            if (i == 2 && p >= 1f) {
                // Gold shimmer sweeping up the tallest bar.
                float sy = base - bh * glow;
                paint.setShader(new LinearGradient(0, sy - 18 * dp, 0, sy + 18 * dp,
                        new int[]{0x00FFFFFF, 0x99FFFFFF, 0x00FFFFFF}, null, Shader.TileMode.CLAMP));
                c.drawRoundRect(r, 6 * dp, 6 * dp, paint);
                paint.setShader(null);
            }
        }

        // Base line.
        float lp = part(t, 0.05f, 0.4f);
        paint.setColor(0xFFEEF2FB);
        float half = (w / 2 + 14 * dp) * lp;
        r.set(cx - half, bottom - 4 * dp, cx + half, bottom + 6 * dp);
        c.drawRoundRect(r, 5 * dp, 5 * dp, paint);

        // Wordmark and tagline slide up.
        float tp = part(t, 0.55f, 1f);
        if (tp > 0) {
            float rise = (1 - tp) * 16 * dp;
            text.setAlpha((int) (255 * tp));
            c.drawText("Riseroom", cx, bottom + 58 * dp + rise, text);
            small.setAlpha((int) (230 * part(t, 0.7f, 1f)));
            c.drawText("Where new music meets the people who love it.", cx, bottom + 84 * dp + rise, small);
        }
        // "by TURBO" and "Runs on TURBO OS" at the bottom of the screen.
        float bp = part(t, 0.75f, 1f);
        if (bp > 0) {
            brand.setAlpha((int) (255 * bp));
            c.drawText("BY TURBO", cx, getHeight() - 70 * dp, brand);
            os.setAlpha((int) (200 * bp));
            c.drawText("Runs on TURBO OS", cx, getHeight() - 48 * dp, os);
        }
    }

    @Override
    protected void onDetachedFromWindow() {
        if (main != null) main.cancel();
        if (shimmer != null) shimmer.cancel();
        super.onDetachedFromWindow();
    }
}
