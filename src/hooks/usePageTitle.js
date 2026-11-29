import { useEffect } from "react";
import { useLanguage } from "../context/LanguageContext";

export default function usePageTitle(title) {
  const { t } = useLanguage();
  useEffect(() => {
    document.title = title ? `${title} | ${t("appName")}` : t("appName");
  }, [title, t]);
}
