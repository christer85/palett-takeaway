// Tabeller som kan vises og gjenopprettes i arkivet: visningsnavn, tittelfelt og lenke
export const ARCHIVE_TABLES = {
  ik_deviations: { label: "Avvik", title: "title", href: (id: string) => `/internkontroll/avvik?id=${id}` },
  ik_risk_assessments: { label: "Risikoanalyse", title: "title", href: (id: string) => `/internkontroll/risiko/${id}` },
  ik_risk_items: { label: "Fare", title: "hazard", href: null },
  ik_handbooks: { label: "Håndbok", title: "title", href: (id: string) => `/internkontroll/handboker/${id}` },
  ik_activities: { label: "Årshjulaktivitet", title: "title", href: null },
  ik_certifications: { label: "Kurs", title: "title", href: null },
  ik_cold_units: { label: "Kjøl/frys", title: "name", href: null },
  ik_cleaning_checklists: { label: "Renholdsliste", title: "name", href: null },
  ik_temperature_logs: { label: "Temperaturmåling", title: "value_c", href: null },
  ik_goods_receipts: { label: "Varemottak", title: "supplier", href: null },
  ik_cleaning_logs: { label: "Renhold utført", title: "done_at", href: null },
} as const;

export type ArchiveTable = keyof typeof ARCHIVE_TABLES;

export const AUDIT_LABEL: Record<string, string> = {
  ...Object.fromEntries(Object.entries(ARCHIVE_TABLES).map(([k, v]) => [k, v.label])),
  ik_settings: "Innstillinger",
  ik_deviation_actions: "Tiltak på avvik",
  ik_deviation_events: "Kommentar på avvik",
  ik_attachments: "Vedlegg",
  ik_risk_actions: "Tiltak på fare",
  ik_handbook_versions: "Håndbokversjon",
  ik_handbook_acks: "Lest og forstått",
  ik_activity_occurrences: "Årshjul-forekomst",
};
