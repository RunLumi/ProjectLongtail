# CMT1A selected-trial evidence audit

This dataset records original factual annotations of two selected published
adult randomized trials. It is **not** a complete literature search, a clinical
guideline, an approval registry, or a list of recommended treatments.

Sources accessed on 2026-12-12:

- Micallef et al. (2009): <https://pubmed.ncbi.nlm.nih.gov/19818690/>,
  DOI `10.1016/S1474-4422(09)70260-1`.
- Pareyson et al. (2011): <https://pubmed.ncbi.nlm.nih.gov/21393063/>,
  DOI `10.1016/S1474-4422(11)70025-4`.

Entity identifiers, looked up on 2026-12-27:

| Entity | OMIM | Open Targets 26.12 |
| --- | --- | --- |
| Charcot-Marie-Tooth disease type 1A | 118220 | `MONDO_0007309` |
| *PMP22* | 601097 | `ENSG00000109099` |
| Ascorbic acid | none | `CHEMBL196` |

OMIM numbers were read from NCBI E-utilities (OMIM and Gene records); the disease
number also matches the Mondo and Open Targets cross-references. The OMIM website
itself was not consulted. An identifier says which entity is meant. It is not
evidence that the compound acts on the gene or helps the disease.

`evidence.json` is valid input to the Offlabel rank CLI. `trials.csv` is a compact
result table for inspection, not raw participant data. No abstracts or full
texts are reproduced. Annotations were extracted with AI assistance and remain
`pending` independent domain review. They do not contribute to a reviewed-evidence
score until that state is legitimately updated.

`contradicts` concerns the tested benefit hypothesis, not evidence of harm.
`PMP22` provides disease context and does not assert that ascorbic acid acts on
that target in people. `approval.status` is deliberately `unverified`.

For the 2011 trial, 277 patients were randomized and 271 were eligible for the
reported analysis after six pretreatment withdrawals. The CSV records the
analysis population; it must not be relabeled as the randomized population.

Original annotations: CC BY 4.0. Source publications retain their own rights.
See [LICENSE-CONTENT.md](../../LICENSE-CONTENT.md).
