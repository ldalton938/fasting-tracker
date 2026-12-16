package app.fasting.healthsync

import android.os.Bundle
import android.util.TypedValue
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity

/** Shown by Health Connect when you tap this app's privacy policy. */
class PrivacyActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val pad = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, 24f, resources.displayMetrics).toInt()
        setContentView(ScrollView(this).apply {
            addView(TextView(this@PrivacyActivity).apply {
                setPadding(pad, pad * 2, pad, pad)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
                text = "Fasting Health Sync: privacy\n\n" +
                    "This personal app reads three things from Health Connect: your step count, the food you log " +
                    "(calories, protein, carbs and fat) and your weight. It keeps one value per day (totals, last weigh-in) and saves those " +
                    "to your own private GitHub repository, " +
                    "where your Fasting app reads them.\n\n" +
                    "It reads nothing else, shares nothing with anyone else, and has no ads or analytics. " +
                    "You can remove its access at any time in Health Connect."
            })
        })
    }
}
