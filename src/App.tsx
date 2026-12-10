import "./App.css";
import Popup from "./components/popup/Popup";
import type { Surface } from "./components/popup/Popup";
import { createMetricsStore } from "./session/store";
import { ChromeStorage } from "./storage/ChromeStorage";
import { SystemClock } from "./utils/clock";

// Composition root of the panel: the only place that knows which concrete
// storage and clock the browser provides.
const clock = new SystemClock();
const store = createMetricsStore(ChromeStorage, clock);
// The same page serves the toolbar popup and the side panel; only the popup is listed as one.
const surface: Surface = chrome.extension.getViews({ type: "popup" }).includes(window)
  ? "popup"
  : "panel";

export default function App() {
  return (
    <div className="flex justify-center w-full">
      <Popup store={store} storage={ChromeStorage} clock={clock} surface={surface} />
    </div>
  );
}
