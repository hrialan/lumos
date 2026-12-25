import { startAnalytics } from "./analytics/counter.ts";
import { startLibrary } from "./ui/library.ts";

await startLibrary();
startAnalytics();
