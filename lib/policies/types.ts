export type PolicyBlock = { type: 'p'; text: string } | { type: 'ul'; items: string[] };

export interface PolicyContent {
  title: string;
  head: string[]; // lines under the title (company name, effective date)
  sections: { title: string | null; blocks: PolicyBlock[] }[];
  closing: string[];
}
