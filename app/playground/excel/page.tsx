import { permanentRedirect } from "next/navigation";

export default function LegacyExcelPlayground() {
  permanentRedirect("/playground/sheets");
}
