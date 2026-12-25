declare module 'pdf-parse' {
  interface PdfResult {
    text: string;
    numpages: number;
  }
  export default function pdfParse(dataBuffer: Buffer): Promise<PdfResult>;
}
