import zlib from "zlib";

// Set environment variable to prevent server starting
process.env.NODE_ENV = "test";

const {
  extractTextFromPdfBuffer,
  verifyDocumentContent,
  pathSanitize,
} = await import("./server.js");

// Helpers to generate mock documents for testing
function generateMockPdf(name, licenseNum, compress = false) {
  const textContent = `BT /F1 12 Tf 70 700 Td (Doctor Name: ${name}) Tj (License Number: ${licenseNum}) Tj ET`;
  const compressed = compress ? zlib.deflateSync(Buffer.from(textContent, "latin1")) : null;
  const streamBlock = compress
    ? `4 0 obj\n<< /Length ${compressed.length} /Filter /FlateDecode >>\nstream\n${compressed.toString("binary")}\nendstream\nendobj`
    : `4 0 obj\n<< /Length ${textContent.length} >>\nstream\n${textContent}\nendstream\nendobj`;

  const pdfStr = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>
endobj
${streamBlock}
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
trailer
<< /Size 6 /Root 1 0 R >>
%%EOF`;

  return Buffer.from(pdfStr, "binary");
}

function toDataUrl(buffer, mimeType) {
  return `data:${mimeType};base64,${buffer.toString("base64")}`;
}

const tests = [];
function addTest(name, fn) {
  tests.push({ name, fn });
}

// ----------------------------------------------------
// Test Cases
// ----------------------------------------------------

addTest("extractTextFromPdfBuffer: should extract text from uncompressed PDF streams", () => {
  const buffer = generateMockPdf("Jane Smith", "98765-XYZ", false);
  const text = extractTextFromPdfBuffer(buffer);
  if (!text.includes("Jane Smith")) throw new Error("Could not find doctor name in extracted text");
  if (!text.includes("98765-XYZ")) throw new Error("Could not find license number in extracted text");
});

addTest("extractTextFromPdfBuffer: should extract text from compressed PDF streams", () => {
  const buffer = generateMockPdf("John Doe", "12345-ABC", true);
  const text = extractTextFromPdfBuffer(buffer);
  if (!text.includes("John Doe")) throw new Error("Could not find doctor name in decompressed text");
  if (!text.includes("12345-ABC")) throw new Error("Could not find license number in decompressed text");
});

addTest("verifyDocumentContent: should verify a matching text PDF", () => {
  const buffer = generateMockPdf("Jane Smith", "98765-XYZ", false);
  const result = verifyDocumentContent("Jane Smith", "98765-XYZ", {
    fileName: "license.pdf",
    fileType: "application/pdf",
    dataUrl: toDataUrl(buffer, "application/pdf"),
  });
  if (result.status !== "Verified") throw new Error(`Expected Verified status, got ${result.status}: ${result.details}`);
});

addTest("verifyDocumentContent: should verify a matching compressed PDF", () => {
  const buffer = generateMockPdf("John Doe", "12345-ABC", true);
  const result = verifyDocumentContent("John Doe", "12345-ABC", {
    fileName: "license.pdf",
    fileType: "application/pdf",
    dataUrl: toDataUrl(buffer, "application/pdf"),
  });
  if (result.status !== "Verified") throw new Error(`Expected Verified status, got ${result.status}: ${result.details}`);
});

addTest("verifyDocumentContent: should match robustly ignoring spacing and casing", () => {
  const buffer = generateMockPdf("Dr. Jane  Smith", "98765-XYZ", false);
  const result = verifyDocumentContent("Jane Smith", "98765xyz", {
    fileName: "license.pdf",
    fileType: "application/pdf",
    dataUrl: toDataUrl(buffer, "application/pdf"),
  });
  if (result.status !== "Verified") throw new Error(`Expected Verified status under robust matching, got ${result.status}: ${result.details}`);
});

addTest("verifyDocumentContent: should match plain text documents", () => {
  const txtContent = "Doctor License details:\nFull Name: Dr. Jane Doe\nLicense Number: 98765-XYZ";
  const buffer = Buffer.from(txtContent, "utf8");
  const result = verifyDocumentContent("Jane Doe", "98765-XYZ", {
    fileName: "license.txt",
    fileType: "text/plain",
    dataUrl: toDataUrl(buffer, "text/plain"),
  });
  if (result.status !== "Verified") throw new Error(`Expected Verified for text document, got ${result.status}`);
});

addTest("verifyDocumentContent: should return Mismatched for name mismatch", () => {
  const buffer = generateMockPdf("Jane Smith", "98765-XYZ", false);
  const result = verifyDocumentContent("John Smith", "98765-XYZ", {
    fileName: "license.pdf",
    fileType: "application/pdf",
    dataUrl: toDataUrl(buffer, "application/pdf"),
  });
  if (result.status !== "Mismatched") throw new Error(`Expected Mismatched, got ${result.status}`);
  if (!result.details.includes("Name mismatch")) throw new Error(`Details should mention Name mismatch: ${result.details}`);
});

addTest("verifyDocumentContent: should return Mismatched for license mismatch", () => {
  const buffer = generateMockPdf("Jane Smith", "98765-XYZ", false);
  const result = verifyDocumentContent("Jane Smith", "54321-ABC", {
    fileName: "license.pdf",
    fileType: "application/pdf",
    dataUrl: toDataUrl(buffer, "application/pdf"),
  });
  if (result.status !== "Mismatched") throw new Error(`Expected Mismatched, got ${result.status}`);
  if (!result.details.includes("License Number mismatch")) throw new Error(`Details should mention License mismatch: ${result.details}`);
});

addTest("verifyDocumentContent: should handle images by returning Unverifiable unless matching strings exist in binary", () => {
  const imgData = Buffer.from("fake-image-bytes-without-text-metadata");
  const result = verifyDocumentContent("Jane Smith", "98765-XYZ", {
    fileName: "license.png",
    fileType: "image/png",
    dataUrl: toDataUrl(imgData, "image/png"),
  });
  if (result.status !== "Unverifiable") throw new Error(`Expected image to return Unverifiable, got ${result.status}`);
});

addTest("verifyDocumentContent: should verify image files if text metadata contains matching details", () => {
  const imgData = Buffer.from("Some headers... Author: Dr. Jane Smith... License: 98765-XYZ");
  const result = verifyDocumentContent("Jane Smith", "98765-XYZ", {
    fileName: "license.png",
    fileType: "image/png",
    dataUrl: toDataUrl(imgData, "image/png"),
  });
  if (result.status !== "Verified") throw new Error(`Expected image containing matching details to be Verified, got ${result.status}`);
});

addTest("verifyDocumentContent: should reject files exceeding size limit", () => {
  // Generate a buffer larger than 5MB
  const largeBuffer = Buffer.alloc(6 * 1024 * 1024);
  const result = verifyDocumentContent("Jane Smith", "98765-XYZ", {
    fileName: "license.pdf",
    fileType: "application/pdf",
    dataUrl: toDataUrl(largeBuffer, "application/pdf"),
  });
  if (result.status !== "Mismatched") throw new Error(`Expected Mismatched for oversize file, got ${result.status}`);
  if (!result.details.includes("size exceeds")) throw new Error(`Expected size warning, got: ${result.details}`);
});

addTest("verifyDocumentContent: should reject unsupported file types", () => {
  const buffer = Buffer.from("some macro code");
  const result = verifyDocumentContent("Jane Smith", "98765-XYZ", {
    fileName: "malicious.exe",
    fileType: "application/octet-stream",
    dataUrl: toDataUrl(buffer, "application/octet-stream"),
  });
  if (result.status !== "Mismatched") throw new Error(`Expected Mismatched for unsupported extension, got ${result.status}`);
  if (!result.details.includes("not allowed")) throw new Error(`Expected not allowed details, got: ${result.details}`);
});

addTest("pathSanitize: should sanitize filenames to protect against directory traversal", () => {
  const dirty = "../../../etc/passwd";
  const clean = pathSanitize(dirty);
  if (clean.includes("..") || clean.includes("/")) {
    throw new Error(`Path sanitization failed. Returned: ${clean}`);
  }
  if (clean !== "passwd") {
    throw new Error(`Expected path component to be extracted. Got: ${clean}`);
  }
});

// ----------------------------------------------------
// Test Runner
// ----------------------------------------------------

async function runTests() {
  console.log("==========================================");
  console.log("      RUNNING DOCUMENT VERIFICATION TESTS ");
  console.log("==========================================\n");
  
  let passedCount = 0;
  let failedCount = 0;

  for (const test of tests) {
    try {
      await test.fn();
      console.log(`✅ PASS: ${test.name}`);
      passedCount++;
    } catch (error) {
      console.error(`❌ FAIL: ${test.name}`);
      console.error(`   Reason: ${error.message}\n`);
      failedCount++;
    }
  }

  console.log("\n==========================================");
  console.log("              TEST SUMMARY                ");
  console.log("==========================================");
  console.log(`TOTAL: ${tests.length}`);
  console.log(`PASSED: ${passedCount}`);
  console.log(`FAILED: ${failedCount}`);
  console.log("==========================================");

  if (failedCount > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests();
