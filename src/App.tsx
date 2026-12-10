import "./App.css";
import Popup from "./components/popup/Popup";
import { createMetricsStore } from "./session/store";
import { ChromeStorage } from "./storage/ChromeStorage";
import { SystemClock } from "./utils/clock";
import { createDefaultPreferences } from "./config/preferences";

// Composition root of the panel: the only place that knows which concrete
// storage, clock and browser language the browser provides.
const clock = new SystemClock();
const store = createMetricsStore(ChromeStorage, clock);
const defaultPreferences = createDefaultPreferences(chrome.i18n.getUILanguage());

export default function App() {
  return (
    <div className="flex justify-center w-full">
      <Popup
        store={store}
        storage={ChromeStorage}
        clock={clock}
        defaultPreferences={defaultPreferences}
      />
    </div>
  );
}
