/**
 * @file Proprietà di Obsidian assenti dai tipi pubblici. Sono facoltative: possono cambiare senza preavviso, quindi il
 * plugin resta utilizzabile anche in loro assenza.
 */
import "obsidian";

declare module "obsidian" {
  interface App {
    /** Apre un file con l'applicazione predefinita. Assente su telefono. */
    openWithDefaultApp?(path: string): void;
    /** Mostra un file nel gestore del sistema. Assente su telefono. */
    showInFolder?(path: string): void;
    getTheme?(): string;
    changeTheme?(id: string): void;
    customCss?: { theme?: string };
    setting?: { open(): void; openTabById(id: string): void };
    commands?: { commands: Record<string, unknown>; executeCommandById(id: string): boolean };
    plugins?: {
      manifests?: Record<string, { version?: string }>;
      enabledPlugins?: Set<string>;
      plugins?: Record<string, { api?: unknown }>;
    };
    internalPlugins?: {
      getPluginById(id: string): { instance?: { openGlobalSearch?(ricerca: string): void } } | null;
    };
  }
  interface WorkspaceLeaf {
    /** Istante dell'ultima attivazione. */
    activeTime?: number;
  }
}
