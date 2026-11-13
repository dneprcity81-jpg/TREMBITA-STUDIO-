package com.trembita.studio;

import static org.junit.Assert.*;

import android.graphics.Bitmap;
import android.os.SystemClock;
import androidx.test.ext.junit.rules.ActivityScenarioRule;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.File;
import java.io.FileOutputStream;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Rule;
import org.junit.Test;
import org.junit.After;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class StudioSmokeTest {
    @Rule public ActivityScenarioRule<MainActivity> activity = new ActivityScenarioRule<>(MainActivity.class);

    private String js(String source) throws Exception {
        CountDownLatch done = new CountDownLatch(1);
        AtomicReference<String> result = new AtomicReference<>();
        activity.getScenario().onActivity(screen -> screen.getBridge().getWebView()
            .evaluateJavascript(source, value -> { result.set(value); done.countDown(); }));
        assertTrue("WebView JavaScript callback timed out: " + source, done.await(60, TimeUnit.SECONDS));
        return result.get();
    }

    private void awaitJs(String expression) throws Exception {
        long deadline = SystemClock.elapsedRealtime() + 120_000;
        String value;
        do {
            value = js("Boolean(" + expression + ")");
            if ("true".equals(value)) return;
            SystemClock.sleep(250);
        } while (SystemClock.elapsedRealtime() < deadline);
        fail("WebView condition failed: " + expression + " (" + value + ")");
    }

    @Test public void launchesOfflineAndUsesNativeStorage() throws Exception {
        awaitJs("document.querySelector('button[title=Play]') && document.querySelector('#root').innerText.includes('TREMBITA')");
        assertEquals("true", js("window.isSecureContext && location.origin === 'https://localhost' && window.Capacitor.getPlatform() === 'android'"));
        assertEquals("true", js("typeof AudioContext === 'function' && typeof OfflineAudioContext === 'function' && !!window.indexedDB"));

        // Exercise the packaged offline assistant through React's actual form.
        js("document.querySelector('button[title=\"ІІ Звукорежисер TREMBITA\"]').click()");
        awaitJs("document.querySelector('form input[type=text]')");
        js("(() => { const input = document.querySelector('form input[type=text]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'темп 110 BPM'); input.dispatchEvent(new Event('input', {bubbles:true})); })()");
        awaitJs("!document.querySelector('form button[type=submit]').disabled");
        js("document.querySelector('form').requestSubmit()");
        awaitJs("document.querySelector('header').innerText.includes('110 BPM')");
        awaitJs("document.body.innerText.includes('Установлен темп 110 BPM')");

        assertEquals("true", js("window.Capacitor.isPluginAvailable('Filesystem') && window.Capacitor.isPluginAvailable('Share')"));
        js("window.__nativeSmoke = 'pending'; window.Capacitor.nativePromise('Filesystem', 'writeFile', {path:'smoke.txt', data:'TREMBITA OK', directory:'CACHE', encoding:'utf8'}).then(() => window.Capacitor.nativePromise('Filesystem', 'readFile', {path:'smoke.txt', directory:'CACHE', encoding:'utf8'})).then(r => window.__nativeSmoke = r.data).catch(e => window.__nativeSmoke = String(e))");
        awaitJs("window.__nativeSmoke === 'TREMBITA OK'");
    }

    @After public void captureDeviceScreen() throws Exception {
        Bitmap screenshot = InstrumentationRegistry.getInstrumentation().getUiAutomation().takeScreenshot();
        File file = new File(InstrumentationRegistry.getInstrumentation().getTargetContext().getExternalFilesDir(null), "smoke.png");
        try (FileOutputStream output = new FileOutputStream(file)) {
            screenshot.compress(Bitmap.CompressFormat.PNG, 100, output);
        }
    }
}
