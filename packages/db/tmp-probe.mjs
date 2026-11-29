import postgres from "postgres";

const sql = postgres("postgresql://oku:oku@localhost:5432/oku");
const rows = await sql`
  select stage, slides
  from lessons
  where id = '186cd85d-d358-4bac-b731-045161671992'
`;
const slides = rows[0]?.slides ?? [];
console.log(rows[0]?.stage, slides.length);
for (const slide of slides) {
  console.log(slide.layout, slide.id, slide.materialId ?? "", slide.source ?? "");
}
await sql.end();
