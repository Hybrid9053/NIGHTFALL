package me.ibrahybrid.nightfall.core.voice

import android.content.Context
import android.speech.tts.TextToSpeech
import java.util.Locale

/** On-device text-to-speech (Samsung/Google TTS engine). Created lazily, only if you enable spoken replies or use voice. */
class Speaker(context: Context) {
    private var ready = false
    private var pending: String? = null
    private val tts: TextToSpeech = TextToSpeech(context.applicationContext) { status ->
        ready = status == TextToSpeech.SUCCESS
        if (ready) { tts.language = Locale.getDefault(); pending?.let { speak(it) }; pending = null }
    }

    fun speak(text: String) {
        val clean = text.replace(Regex("[*#`_>]"), "").take(3500)
        if (!ready) { pending = clean; return }
        tts.speak(clean, TextToSpeech.QUEUE_FLUSH, null, "nf")
    }

    fun stop() { tts.stop() }
    fun shutdown() { tts.shutdown() }
}
