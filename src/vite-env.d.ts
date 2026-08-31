/// <reference types="vite/client" />

interface Window {
  electronAPI?: {
    platform: string;
    searchMedicines: (query: string) => Promise<{
      name: string;
      manufacturer: string;
      genericName: string;
    }[]>;
  };
}
