import { permanentRedirect } from "next/navigation";

export default function LegacyExcelPage() {
  permanentRedirect("/sheets");
}
