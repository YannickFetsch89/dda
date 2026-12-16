"use client";
// App-Version im Abschnitt „Über dies.das“ der Profil-Seite (Plan App-Erlebnis E7/U1); im Browser leer.
import { useEffect, useState } from "react";
import { appVersion } from "@/lib/app";

export function AppVersion() {
  const [version, setVersion] = useState<string | null>(null);
  useEffect(() => {
    let aus = false;
    void appVersion().then((v) => {
      if (!aus) setVersion(v);
    });
    return () => {
      aus = true;
    };
  }, []);
  if (!version) return null;
  return <p className="app-ueber__version">App-Version {version}</p>;
}
