import { jsPDF } from "jspdf";
import type { ConsolidatedReportSections, StudentProfile, MultiAgentAssessmentSnapshot } from "../domain/types.ts";
import { formatAcademicYearLabel } from "../domain/profileSync.ts";

export interface PdfExportOptions {
  report: NonNullable<MultiAgentAssessmentSnapshot["consolidatedReport"]>;
  profile?: StudentProfile | null;
  filename?: string;
  isLearningPlanOnly?: boolean;
}

export function generateCareerReportPdf({
  report,
  profile,
  filename = "Utkarsh_CareerOS_Career_Report.pdf",
  isLearningPlanOnly = false,
}: PdfExportOptions): { success: boolean; error?: string } {
  try {
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;
    const contentWidth = pageWidth - margin * 2;
    let cursorY = margin;

    const checkNewPage = (neededHeight: number) => {
      if (cursorY + neededHeight > pageHeight - margin) {
        doc.addPage();
        cursorY = margin;
        addHeaderFooter();
      }
    };

    const addHeaderFooter = () => {
      const pageNum = doc.getNumberOfPages();
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(23, 107, 80); // #176B50 emerald
      doc.text("UTKARSH CAREEROS — INTELLIGENCE REPORT", margin, 10);

      doc.setFont("helvetica", "normal");
      doc.setTextColor(148, 163, 184); // slate-400
      doc.text(`Page ${pageNum}`, pageWidth - margin, pageHeight - 10, { align: "right" });
      doc.text("Discover Your Potential. Design Your Future.", margin, pageHeight - 10);
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
    };

    // First page header
    doc.setFillColor(16, 27, 43); // deep navy #101B2B
    doc.rect(0, 0, pageWidth, 40, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(255, 255, 255);
    doc.text(isLearningPlanOnly ? "Utkarsh CareerOS — Learning Plan" : "Utkarsh CareerOS — Multi-Agent Career Report", margin, 18);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(201, 164, 92); // champagne gold
    doc.text(`Target Career: ${report.targetCareerTitle ?? "General Alignment"} | Profile v${report.profileVersion ?? 1}`, margin, 26);
    if (profile) {
      doc.text(`Student: ${profile.identity.fullName} | Stage: ${profile.careerStage.toUpperCase()} | ${formatAcademicYearLabel(profile.identity.academicYear)}`, margin, 33);
    }

    cursorY = 48;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(`Generated At: ${new Date(report.generatedAt).toLocaleString()} | Assessment ID: ${report.assessmentId}`, margin, cursorY);
    cursorY += 8;

    const sections = report.sections as ConsolidatedReportSections;
    const sectionKeys = isLearningPlanOnly ? ([10] as const) : ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17] as const);

    const sectionTitles: Record<number, string> = {
      1: "1. Executive Career Summary",
      2: "2. Student Profile Analysis",
      3: "3. Strengths and Development Areas",
      4: "4. Ranked Career Recommendations",
      5: "5. Career-Fit Explanations",
      6: "6. Readiness Assessment & Transparent Score",
      7: "7. Recommended Education and Career Pathways",
      8: "8. Short-, Medium- and Long-Term Roadmap",
      9: "9. Skill-Gap Analysis",
      10: "10. Learning Recommendations",
      11: "11. Project and Portfolio Recommendations",
      12: "12. Internship and Hackathon Opportunity Section",
      13: "13. Scholarship and Competition Recommendations",
      14: "14. Professional Identity Guidance",
      15: "15. First-Week Action Plan",
      16: "16. Long-Term Milestones",
      17: "17. Important Assumptions and Limitations",
    };

    for (const num of sectionKeys) {
      const secData = sections[num] as any;
      if (!secData) continue;

      checkNewPage(18);
      doc.setFillColor(241, 245, 249);
      doc.roundedRect(margin, cursorY, contentWidth, 8, 1, 1, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(16, 27, 43);
      doc.text(sectionTitles[num] || `Section ${num}`, margin + 3, cursorY + 5.5);
      cursorY += 12;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(51, 65, 85);

      // Render content depending on section
      let textContent = "";
      if (typeof secData === "string") {
        textContent = secData;
      } else if (secData.summary) {
        textContent = secData.summary;
      } else if (secData.overview) {
        textContent = secData.overview;
      } else {
        textContent = JSON.stringify(secData, null, 2);
      }

      // If section 10 has courses, list them explicitly
      if (num === 10 && secData.courses && Array.isArray(secData.courses)) {
        for (const course of secData.courses) {
          checkNewPage(15);
          doc.setFont("helvetica", "bold");
          doc.text(`• ${course.courseName || course.title || "Course"} (${course.platform || course.provider || "Platform"})`, margin + 3, cursorY);
          cursorY += 5;
          doc.setFont("helvetica", "normal");
          if (course.skillsCovered) doc.text(`  Skills: ${Array.isArray(course.skillsCovered) ? course.skillsCovered.join(", ") : course.skillsCovered}`, margin + 5, cursorY), cursorY += 5;
          if (course.whyRecommended) doc.text(`  Why: ${course.whyRecommended}`, margin + 5, cursorY), cursorY += 5;
          if (course.duration) doc.text(`  Duration: ${course.duration} | Cost: ${course.cost || "Free"}`, margin + 5, cursorY), cursorY += 5;
          if (course.url) doc.text(`  URL: ${course.url}`, margin + 5, cursorY), cursorY += 5;
          cursorY += 2;
        }
      } else {
        const splitText = doc.splitTextToSize(textContent, contentWidth - 6);
        for (const line of splitText) {
          checkNewPage(6);
          doc.text(line, margin + 3, cursorY);
          cursorY += 5;
        }
      }

      cursorY += 6;
    }

    // Save or output as blob/download
    const pdfOutput = doc.output("blob");
    const blobUrl = URL.createObjectURL(pdfOutput);
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => {
      URL.revokeObjectURL(blobUrl);
    }, 10000);

    return { success: true };
  } catch (err: unknown) {
    console.error("Failed to generate PDF:", err);
    return { success: false, error: err instanceof Error ? err.message : "Unknown PDF generation error" };
  }
}
