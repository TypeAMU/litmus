import { addDocument } from "@/lib/documents";
import { extractText } from "unpdf";
import mammoth from "mammoth";

export async function POST(request: Request) {
  const formData = await request.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return Response.json({ error: "No file provided" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  let text = "";

  try {
    if (file.name.endsWith(".pdf")) {
      const { text: pdfPages } = await extractText(new Uint8Array(buffer));
      text = Array.isArray(pdfPages) ? pdfPages.join("\n") : String(pdfPages);
    } else if (
      file.name.endsWith(".docx") ||
      file.name.endsWith(".doc")
    ) {
      const result = await mammoth.extractRawText({ buffer });
      text = result.value;
    } else if (file.name.endsWith(".txt") || file.name.endsWith(".md")) {
      text = buffer.toString("utf-8");
    } else {
      return Response.json(
        { error: "Unsupported file type. Please upload PDF, DOCX, TXT, or MD files." },
        { status: 400 }
      );
    }
  } catch (err) {
    console.error("File parse error:", err);
    return Response.json(
      { error: "Failed to parse file. Please ensure it is a valid document." },
      { status: 500 }
    );
  }

  if (!text.trim()) {
    return Response.json(
      { error: "No text content found in the document." },
      { status: 400 }
    );
  }

  const id = crypto.randomUUID();
  const doc = addDocument(id, file.name, text);

  return Response.json({
    id: doc.id,
    name: doc.name,
    length: text.length,
    chunkCount: doc.chunkCount,
    preview: text.slice(0, 200),
  });
}
