interface Entity { name: string; omim?: string; openTargets?: string }

export const entityLabel = ({ name, omim, openTargets }: Entity) => [name, omim && `OMIM:${omim}`, openTargets].filter(Boolean).join(' ');
