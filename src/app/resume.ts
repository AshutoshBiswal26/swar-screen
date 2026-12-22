import { fields, labels, type Profile } from "./market";

// Browser shaping keeps mixed Devanagari and Latin text intact, even offline.
export async function resumePDF(profile: Profile) {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const canvas = document.createElement("canvas");
  canvas.width = 1240;
  canvas.height = 1754;
  const ctx = canvas.getContext("2d")!;
  let y = 0;
  function page() {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 1240, 1754);
    ctx.fillStyle = "#08685c";
    ctx.fillRect(80, 70, 1080, 9);
    y = 150;
  }
  async function save() {
    const png = await pdf.embedPng(canvas.toDataURL("image/png"));
    pdf
      .addPage([595, 842])
      .drawImage(png, { x: 0, y: 0, width: 595, height: 842 });
  }
  page();
  for (const field of fields) {
    if (!profile[field]) continue;
    if (y > 1490) {
      await save();
      page();
    }
    if (field !== "name") {
      ctx.font = "bold 24px sans-serif";
      ctx.fillStyle = "#08685c";
      ctx.fillText(labels[field].toUpperCase(), 80, y);
      y += 43;
    }
    const font = field === "name" ? "bold 46px sans-serif" : "30px sans-serif";
    const lineHeight = field === "name" ? 66 : 46;
    async function draw(line: string) {
      if (y > 1650) {
        await save();
        page();
      }
      ctx.font = font;
      ctx.fillStyle = "#172e32";
      ctx.fillText(line, 80, y);
      y += lineHeight;
    }
    ctx.font = font;
    for (const paragraph of profile[field].split("\n")) {
      let line = "";
      for (const word of paragraph.split(/\s+/)) {
        if (ctx.measureText(line + " " + word).width > 1070 && line) {
          await draw(line);
          line = "";
        }
        for (const char of (line ? " " : "") + word) {
          if (ctx.measureText(line + char).width > 1070) {
            await draw(line);
            line = "";
          }
          line += char;
        }
      }
      if (line) await draw(line);
    }
    y += 27;
  }
  await save();
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([new Uint8Array(await pdf.save())], { type: "application/pdf" }),
  );
  link.download = "SwarScreen-resume.pdf";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
