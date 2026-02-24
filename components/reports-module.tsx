'use client';

import React from 'react';
import { 
  FileText, 
  Download, 
  TrendingUp, 
  AlertCircle,
  Calendar
} from 'lucide-react';
import { format } from 'date-fns';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ARRecord } from './ar-module';
import { APRecord } from './ap-module';
import { formatCurrency } from '@/lib/utils';

interface ReportsModuleProps {
  arRecords: ARRecord[];
  apRecords: APRecord[];
}

export default function ReportsModule({ arRecords, apRecords }: ReportsModuleProps) {
  
  const exportToExcel = () => {
    const wb = XLSX.utils.book_new();
    
    // AR Sheet
    const arData = arRecords.map(r => ({
      'Customer': r.customerName,
      'Invoice #': r.invoiceNo,
      'Due Date': r.dueDate,
      'Amount': r.invoiceAmount,
      'Balance': r.balanceDue,
      'Status': r.paymentStatus,
      'Aging': r.agingRemarks
    }));
    const arWs = XLSX.utils.json_to_sheet(arData);
    XLSX.utils.book_append_sheet(wb, arWs, 'Receivables');

    // AP Sheet
    const apData = apRecords.map(r => ({
      'Supplier': r.supplierName,
      'Ref #': r.referenceNo,
      'Due Date': r.dueDate,
      'Amount': r.amount,
      'Status': r.status,
      'Aging': r.agingRemarks
    }));
    const apWs = XLSX.utils.json_to_sheet(apData);
    XLSX.utils.book_append_sheet(wb, apWs, 'Payables');

    XLSX.writeFile(wb, `IDNP_Logistics_Report_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    
    doc.setFontSize(18);
    doc.text('IDNP GLOBAL LOGISTICS INC.', 14, 20);
    doc.setFontSize(12);
    doc.text('Aging Summary Report', 14, 30);
    doc.text(`Generated on: ${format(new Date(), 'MMMM dd, yyyy')}`, 14, 38);

    // AR Table
    doc.setFontSize(14);
    doc.text('Accounts Receivable', 14, 50);
    autoTable(doc, {
      startY: 55,
      head: [['Customer', 'Invoice #', 'Due Date', 'Balance', 'Aging']],
      body: arRecords.map(r => [
        r.customerName, 
        r.invoiceNo, 
        r.dueDate, 
        formatCurrency(r.balanceDue), 
        r.agingRemarks
      ]),
    });

    // AP Table
    const finalY = (doc as any).lastAutoTable.finalY || 150;
    doc.text('Accounts Payable', 14, finalY + 15);
    autoTable(doc, {
      startY: finalY + 20,
      head: [['Supplier', 'Ref #', 'Due Date', 'Amount', 'Aging']],
      body: apRecords.map(r => [
        r.supplierName, 
        r.referenceNo, 
        r.dueDate, 
        formatCurrency(r.amount), 
        r.agingRemarks
      ]),
    });

    doc.save(`IDNP_Logistics_Report_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <ReportCard 
          title="Monthly Aging Report" 
          description="Detailed breakdown of all outstanding invoices categorized by aging buckets."
          icon={<Calendar className="text-indigo-600" />}
          onExportExcel={exportToExcel}
          onExportPDF={exportToPDF}
        />
        <ReportCard 
          title="Outstanding Summary" 
          description="High-level summary of total receivables and payables with current vs overdue status."
          icon={<TrendingUp className="text-emerald-600" />}
          onExportExcel={exportToExcel}
          onExportPDF={exportToPDF}
        />
      </div>
    </div>
  );
}

function ReportCard({ title, description, icon, onExportExcel, onExportPDF }: any) {
  return (
    <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm flex flex-col h-full">
      <div className="flex items-center gap-4 mb-6">
        <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center">
          {icon}
        </div>
        <h3 className="text-xl font-black text-slate-900">{title}</h3>
      </div>
      <p className="text-slate-500 text-sm mb-8 flex-1">{description}</p>
      <div className="flex gap-3 mt-auto">
        <button 
          onClick={onExportExcel}
          className="flex-1 px-4 py-2.5 bg-emerald-50 text-emerald-700 rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-emerald-100 transition-colors"
        >
          <Download size={14} /> Excel
        </button>
        <button 
          onClick={onExportPDF}
          className="flex-1 px-4 py-2.5 bg-rose-50 text-rose-700 rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-rose-100 transition-colors"
        >
          <FileText size={14} /> PDF
        </button>
      </div>
    </div>
  );
}
