import type { ReactNode } from "react";
import {DatePickerBehavior} from "./components/date-picker-behavior";
import "./date-picker.css";

export const metadata = {
  title: "FTT — For Taiwan Teacher · 小班試用版",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="zh-Hant"><body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#f8fafc", color: "#172033" }}><DatePickerBehavior/>{children}</body></html>;
}
