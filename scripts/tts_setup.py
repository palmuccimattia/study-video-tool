"""Configura espeak-ng (necessario a Kokoro per l'italiano) usando il binario
   incluso nel pacchetto pip espeakng-loader, senza installer di sistema."""
import os


def setup_espeak():
    try:
        import espeakng_loader
        lib = espeakng_loader.get_library_path()
        data = espeakng_loader.get_data_path()
        os.environ.setdefault("PHONEMIZER_ESPEAK_LIBRARY", lib)
        os.environ.setdefault("ESPEAK_DATA_PATH", data)
        try:
            from phonemizer.backend.espeak.wrapper import EspeakWrapper
            if hasattr(EspeakWrapper, "set_library"):
                EspeakWrapper.set_library(lib)
            if hasattr(EspeakWrapper, "set_data_path"):
                EspeakWrapper.set_data_path(data)
        except Exception as e:
            print("[tts_setup] phonemizer wrapper non configurato:", e)
        return lib
    except Exception as e:
        print("[tts_setup] espeakng-loader non disponibile:", e)
        return None
