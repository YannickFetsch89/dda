package events.diesdas.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.os.Build;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        kanaeleAnlegen();
    }

    /**
     * Zwei Mitteilungskanäle (Plan App, Abschnitt 4 „Mitteilung“). Der Versand-Job setzt die Kennung in
     * android.notification.channel_id. Ein neuer Kanal braucht ein App-Release (Abschnitt 7).
     */
    private void kanaeleAnlegen() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager == null) return;

        NotificationChannel erinnerungen = new NotificationChannel(
            getString(R.string.kanal_erinnerungen),
            getString(R.string.kanal_erinnerungen_name),
            NotificationManager.IMPORTANCE_DEFAULT
        );
        erinnerungen.setDescription(getString(R.string.kanal_erinnerungen_text));

        NotificationChannel wochenende = new NotificationChannel(
            getString(R.string.kanal_wochenende),
            getString(R.string.kanal_wochenende_name),
            NotificationManager.IMPORTANCE_DEFAULT
        );
        wochenende.setDescription(getString(R.string.kanal_wochenende_text));

        manager.createNotificationChannel(erinnerungen);
        manager.createNotificationChannel(wochenende);
    }
}
