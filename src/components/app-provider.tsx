import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { readAllData } from "@/lib/services";
import { scopeSupplierData } from "@/lib/report-data";
import { EMPTY_DATA, type AppData } from "@/types";

interface AppDataContextValue {
  data: AppData;
  loading: boolean;
}

const AppDataContext = createContext<AppDataContextValue>({ data: EMPTY_DATA, loading: true });

export function AppDataProvider({ children }: { children: ReactNode }) {
  const data = useLiveQuery(() => readAllData(), []);
  useEffect(() => {
    const theme = data?.settings.find((setting) => setting.key === "theme")?.value ?? "light";
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
  }, [data?.settings]);

  return (
    <AppDataContext.Provider value={{ data: data ?? EMPTY_DATA, loading: data === undefined }}>
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData() {
  return useContext(AppDataContext);
}

export function SupplierDataProvider({ supplierId, children }: { supplierId: string; children: ReactNode }) {
  const { data, loading } = useAppData();
  return <AppDataContext.Provider value={{ data: scopeSupplierData(data, supplierId), loading }}>{children}</AppDataContext.Provider>;
}
