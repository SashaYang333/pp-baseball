export type GlossaryCategory =
  | "batting"
  | "pitching"
  | "defense"
  | "baserunning"
  | "general";

export interface GlossaryTerm {
  id: string;
  term: string;
  englishTerm: string;
  abbreviation?: string;
  category: GlossaryCategory;
  summary: string;
  detail?: string;
}
