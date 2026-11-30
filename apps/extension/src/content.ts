// Injected into the active tab only when the user opens the popup (activeTab).
// Reads the page the user is already looking at: no server fetch, so no bot wall.
import { signalsFromDocument } from '@wntd/extractor';

(globalThis as unknown as { __wntdSignals: unknown }).__wntdSignals = signalsFromDocument(document, location.href);
