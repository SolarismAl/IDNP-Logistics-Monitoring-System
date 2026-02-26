'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { 
  Search, 
  Plus, 
  Edit2, 
  Trash2, 
  Eye, 
  X, 
  Upload, 
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
  Filter,
  MoreVertical,
  ArrowUpDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import { 
  cn, 
  formatCurrency, 
  calculateDueDate, 
  calculateDaysOverdue, 
  getAgingRemarks, 
  deriveStatus,
  convertImageToWebP
} from '@/lib/utils';

export interface Payment {
  id: string;
  date: string;
  amount: number;
  referenceNo: string;
}

export interface ARRecord {
  id: string;
  currency: 'PHP' | 'USD';
  accountHolder: string;
  billingStatementNo: string;
  invoiceNo: string;
  arNo: string;
  invoiceDateReceived: string;
  salesReferenceNo: string;
  customerName: string;
  houseBillOfLading: string;
  vatableAmount: number;
  vatAmount: number;
  nonVatableAmount: number;
  soaAmount: number;
  invoiceAmount: number;
  paymentTerms: number;
  dueDate: string;
  balanceDue: number;
  paymentStatus: string;
  daysOverdue: number;
  agingRemarks: string;
  transactionSlipImage?: string;
  payments?: Payment[];
}

const INITIAL_AR: ARRecord[] = [
  {
    id: '1',
    currency: 'PHP',
    accountHolder: 'IDnP Logistics',
    billingStatementNo: 'BS-2024-001',
    invoiceNo: 'INV-1001',
    arNo: 'AR-5001',
    invoiceDateReceived: '2024-01-10',
    salesReferenceNo: 'REF-99',
    customerName: 'Oceanic Shipping Co.',
    houseBillOfLading: 'HBL-7788',
    vatableAmount: 10000,
    vatAmount: 1200,
    nonVatableAmount: 0,
    soaAmount: 11200,
    invoiceAmount: 11200,
    paymentTerms: 30,
    dueDate: '2024-02-09',
    balanceDue: 11200,
    paymentStatus: 'Overdue',
    daysOverdue: 14,
    agingRemarks: '1-30 Days',
  }
];

interface ARModuleProps {
  records: ARRecord[];
  onUpdate: (records: ARRecord[]) => void;
}

import { useToast } from '@/context/toast-context';
import { saveARRecord, deleteARRecord } from '@/lib/db';

export default function ARModule({ records, onUpdate }: ARModuleProps) {
  const { showToast, updateToast, removeToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [currencyFilter, setCurrencyFilter] = useState<'All' | 'PHP' | 'USD'>('All');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<ARRecord | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedRecordForPayment, setSelectedRecordForPayment] = useState<ARRecord | null>(null);
  const [recordToDelete, setRecordToDelete] = useState<string | null>(null);
  const [paymentToDelete, setPaymentToDelete] = useState<string | null>(null);

  // Payment Form State
  const [paymentForm, setPaymentForm] = useState({
    date: format(new Date(), 'yyyy-MM-dd'),
    amount: 0,
    referenceNo: '',
  });

  // Form State
  const [formData, setFormData] = useState<Partial<ARRecord>>({
    currency: 'PHP',
    accountHolder: 'IDnP GLOBAL LOGISTICS INC.',
    invoiceDateReceived: format(new Date(), 'yyyy-MM-dd'),
    paymentTerms: 30,
    vatableAmount: 0,
    vatAmount: 0,
    nonVatableAmount: 0,
    soaAmount: 0,
    invoiceAmount: 0,
    balanceDue: 0,
    payments: [],
  });

  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const matchesSearch = r.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            r.invoiceNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            r.arNo.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCurrency = currencyFilter === 'All' || r.currency === currencyFilter;
      return matchesSearch && matchesCurrency;
    });
  }, [records, searchQuery, currencyFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, currencyFilter]);

  const totalPages = Math.ceil(filteredRecords.length / itemsPerPage);
  const paginatedRecords = filteredRecords.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    const updatedData = { ...formData, [name]: value };

    // Auto-calculations
    if (name === 'invoiceDateReceived' || name === 'paymentTerms') {
      const date = updatedData.invoiceDateReceived || format(new Date(), 'yyyy-MM-dd');
      const terms = Number(updatedData.paymentTerms) || 0;
      updatedData.dueDate = format(calculateDueDate(date, terms), 'yyyy-MM-dd');
    }

    if (name === 'vatableAmount' || name === 'vatAmount' || name === 'nonVatableAmount') {
      const vatable = Number(updatedData.vatableAmount) || 0;
      const vat = Number(updatedData.vatAmount) || 0;
      const nonVatable = Number(updatedData.nonVatableAmount) || 0;
      updatedData.soaAmount = vatable + vat + nonVatable;
      updatedData.invoiceAmount = vatable + vat + nonVatable;
      updatedData.balanceDue = vatable + vat + nonVatable;
    }

    setFormData(updatedData);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const webpDataUrl = await convertImageToWebP(file);
        setFormData(prev => ({ ...prev, transactionSlipImage: webpDataUrl }));
      } catch (error) {
        console.error('Image conversion error:', error);
        showToast('Failed to process image', 'error');
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const dueDate = formData.dueDate || format(calculateDueDate(formData.invoiceDateReceived!, Number(formData.paymentTerms!)), 'yyyy-MM-dd');
    const daysOverdue = calculateDaysOverdue(dueDate);
    const agingRemarks = getAgingRemarks(daysOverdue);
    const status = deriveStatus(Number(formData.balanceDue), Number(formData.invoiceAmount), dueDate, formData.paymentStatus);

    const newRecord: ARRecord = {
      ...(formData as ARRecord),
      currency: formData.currency || 'PHP',
      id: editingRecord?.id || '',
      dueDate,
      daysOverdue,
      agingRemarks,
      paymentStatus: status,
      payments: formData.payments || [],
    };

    const toastId = showToast('Saving record...', 'loading');
    try {
      const savedRecord = await saveARRecord(newRecord);

      if (editingRecord) {
        onUpdate(records.map(r => r.id === editingRecord.id ? savedRecord : r));
        updateToast(toastId, 'Record updated successfully', 'success');
      } else {
        onUpdate([savedRecord, ...records]);
        updateToast(toastId, 'New record added successfully', 'success');
      }

      setIsModalOpen(false);
      setEditingRecord(null);
      setFormData({
        currency: 'PHP',
        accountHolder: 'IDnP GLOBAL LOGISTICS INC.',
        invoiceDateReceived: format(new Date(), 'yyyy-MM-dd'),
        paymentTerms: 30,
        vatableAmount: 0,
        vatAmount: 0,
        nonVatableAmount: 0,
        soaAmount: 0,
        invoiceAmount: 0,
        balanceDue: 0,
      });
    } catch (error: any) {
      console.error('Save error:', error);
      updateToast(toastId, error.message || 'Failed to save record', 'error');
    }
  };

  const handleDelete = async () => {
    if (!recordToDelete) return;
    const toastId = showToast('Deleting record...', 'loading');
    try {
      await deleteARRecord(recordToDelete);
      onUpdate(records.filter(r => r.id !== recordToDelete));
      updateToast(toastId, 'Record deleted', 'warning');
    } catch (error: any) {
      console.error('Delete error:', error);
      updateToast(toastId, error.message || 'Failed to delete record', 'error');
    } finally {
      setRecordToDelete(null);
    }
  };

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecordForPayment) return;

    const newPayment: Payment = {
      id: Math.random().toString(36).substr(2, 9),
      ...paymentForm,
    };

    const updatedPayments = [...(selectedRecordForPayment.payments || []), newPayment];
    const totalPaid = updatedPayments.reduce((sum, p) => sum + p.amount, 0);
    const newBalance = selectedRecordForPayment.invoiceAmount - totalPaid;
    
    const status = deriveStatus(newBalance, selectedRecordForPayment.invoiceAmount, selectedRecordForPayment.dueDate);

    const updatedRecord: ARRecord = {
      ...selectedRecordForPayment,
      payments: updatedPayments,
      balanceDue: newBalance,
      paymentStatus: status,
    };

    const toastId = showToast('Adding payment...', 'loading');
    try {
      const savedRecord = await saveARRecord(updatedRecord);
      onUpdate(records.map(r => r.id === selectedRecordForPayment.id ? savedRecord : r));
      setIsPaymentModalOpen(false);
      setSelectedRecordForPayment(null);
      setPaymentForm({ date: format(new Date(), 'yyyy-MM-dd'), amount: 0, referenceNo: '' });
      updateToast(toastId, 'Payment added successfully', 'success');
    } catch (error: any) {
      console.error('Payment error:', error);
      updateToast(toastId, error.message || 'Failed to add payment', 'error');
    }
  };

  const handleRemovePayment = async () => {
    if (!selectedRecordForPayment || !paymentToDelete) return;

    const updatedPayments = (selectedRecordForPayment.payments || []).filter(p => p.id !== paymentToDelete);
    const totalPaid = updatedPayments.reduce((sum, p) => sum + p.amount, 0);
    const newBalance = selectedRecordForPayment.invoiceAmount - totalPaid;
    
    const status = deriveStatus(newBalance, selectedRecordForPayment.invoiceAmount, selectedRecordForPayment.dueDate);

    const updatedRecord: ARRecord = {
      ...selectedRecordForPayment,
      payments: updatedPayments,
      balanceDue: newBalance,
      paymentStatus: status,
    };

    const toastId = showToast('Removing payment...', 'loading');
    try {
      const savedRecord = await saveARRecord(updatedRecord);
      onUpdate(records.map(r => r.id === selectedRecordForPayment.id ? savedRecord : r));
      setSelectedRecordForPayment(savedRecord); // Update local state to reflect change in modal
      updateToast(toastId, 'Payment removed', 'warning');
    } catch (error: any) {
      console.error('Remove payment error:', error);
      updateToast(toastId, error.message || 'Failed to remove payment', 'error');
    } finally {
      setPaymentToDelete(null);
    }
  };

  const openEditModal = (record: ARRecord) => {
    setEditingRecord(record);
    setFormData(record);
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* AR Toolbar */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="relative w-full md:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            type="text" 
            placeholder="Search by Customer, Invoice, or AR #..." 
            className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="flex bg-white border border-slate-200 rounded-xl p-1">
            {(['All', 'PHP', 'USD'] as const).map(curr => (
              <button
                key={curr}
                onClick={() => setCurrencyFilter(curr)}
                className={cn(
                  "px-4 py-1.5 text-sm font-bold rounded-lg transition-colors",
                  currencyFilter === curr 
                    ? "bg-slate-900 text-white shadow-sm" 
                    : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"
                )}
              >
                {curr}
              </button>
            ))}
          </div>
          <button 
            onClick={() => {
              setEditingRecord(null);
              setFormData({
                currency: 'PHP',
                accountHolder: 'IDnP GLOBAL LOGISTICS INC.',
                invoiceDateReceived: format(new Date(), 'yyyy-MM-dd'),
                paymentTerms: 30,
                vatableAmount: 0,
                vatAmount: 0,
                nonVatableAmount: 0,
                soaAmount: 0,
                invoiceAmount: 0,
                balanceDue: 0,
              });
              setIsModalOpen(true);
            }}
            className="flex-1 md:flex-none px-4 py-2 bg-slate-900 text-white rounded-xl font-medium hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"
          >
            <Plus size={18} />
            Add Record
          </button>
        </div>
      </div>

      {/* AR Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1200px]">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">Customer / AR #</th>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">Invoice Info</th>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">Dates</th>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">Amounts</th>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">Aging</th>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">Status</th>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-400 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedRecords.map((record) => (
                <tr key={record.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex flex-col">
                      <span className="font-bold text-slate-900">{record.customerName}</span>
                      <span className="text-xs text-slate-500 font-mono">{record.arNo}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col text-sm">
                      <span className="text-slate-700 font-medium">Inv: {record.invoiceNo}</span>
                      <span className="text-xs text-slate-500">BS: {record.billingStatementNo}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col text-sm">
                      <div className="flex items-center gap-1 text-slate-500">
                        <span className="text-[10px] font-bold uppercase w-8">Rec:</span>
                        <span>{format(new Date(record.invoiceDateReceived), 'MMM dd, yy')}</span>
                      </div>
                      <div className="flex items-center gap-1 text-slate-900 font-medium">
                        <span className="text-[10px] font-bold uppercase w-8">Due:</span>
                        <span>{format(new Date(record.dueDate), 'MMM dd, yy')}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col text-sm">
                      <span className="text-slate-400 text-xs line-through">{formatCurrency(record.invoiceAmount, record.currency)}</span>
                      <span className="font-bold text-emerald-600">{formatCurrency(record.balanceDue, record.currency)}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col">
                      <span className={cn(
                        "text-xs font-bold px-2 py-0.5 rounded-md w-fit",
                        record.agingRemarks === '90+ Days' ? "bg-rose-100 text-rose-700" : "bg-slate-100 text-slate-600"
                      )}>
                        {record.agingRemarks}
                      </span>
                      <span className="text-[10px] text-slate-400 mt-1">{record.daysOverdue} days overdue</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                      record.paymentStatus === 'Paid' && "bg-emerald-100 text-emerald-700",
                      record.paymentStatus === 'Pending' && "bg-amber-100 text-amber-700",
                      record.paymentStatus === 'Overdue' && "bg-rose-100 text-rose-700",
                      record.paymentStatus === 'Partially Paid' && "bg-indigo-100 text-indigo-700",
                      record.paymentStatus === 'Cancelled' && "bg-slate-200 text-slate-600"
                    )}>
                      {record.paymentStatus}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {record.transactionSlipImage && (
                        <button 
                          onClick={() => setPreviewImage(record.transactionSlipImage!)}
                          className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                          title="View Slip"
                        >
                          <ImageIcon size={16} />
                        </button>
                      )}
                      <button 
                        onClick={() => {
                          setSelectedRecordForPayment(record);
                          setIsPaymentModalOpen(true);
                        }}
                        className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                        title="Add Payment"
                      >
                        <Plus size={16} />
                      </button>
                      <button 
                        onClick={() => openEditModal(record)}
                        className="p-2 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-all"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        onClick={() => setRecordToDelete(record.id)}
                        className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 bg-white border-t border-slate-100 rounded-b-3xl">
            <div className="flex justify-between flex-1 sm:hidden">
              <button
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="relative inline-flex items-center px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="relative inline-flex items-center px-4 py-2 ml-3 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50"
              >
                Next
              </button>
            </div>
            <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-slate-500">
                  Showing <span className="font-bold text-slate-900">{(currentPage - 1) * itemsPerPage + 1}</span> to <span className="font-bold text-slate-900">{Math.min(currentPage * itemsPerPage, filteredRecords.length)}</span> of{' '}
                  <span className="font-bold text-slate-900">{filteredRecords.length}</span> results
                </p>
              </div>
              <div>
                <nav className="inline-flex -space-x-px rounded-lg shadow-sm" aria-label="Pagination">
                  <button
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center px-2 py-2 text-slate-400 bg-white border border-slate-200 rounded-l-lg hover:bg-slate-50 disabled:opacity-50"
                  >
                    <span className="sr-only">Previous</span>
                    <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                  </button>
                  <button
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                    disabled={currentPage === totalPages}
                    className="relative inline-flex items-center px-2 py-2 text-slate-400 bg-white border border-slate-200 rounded-r-lg hover:bg-slate-50 disabled:opacity-50"
                  >
                    <span className="sr-only">Next</span>
                    <ChevronRight className="w-5 h-5" aria-hidden="true" />
                  </button>
                </nav>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal for Add/Edit */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <h2 className="text-xl font-bold text-slate-900">
                  {editingRecord ? 'Edit AR Record' : 'New AR Record'}
                </h2>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                  <X size={20} />
                </button>
              </div>
            
            <form onSubmit={handleSubmit} className="p-8 overflow-y-auto space-y-8">
              {/* Section 0: Currency */}
              <div className="p-4 bg-slate-900 rounded-2xl flex items-center justify-between">
                <span className="text-white font-bold text-sm">Transaction Currency</span>
                <div className="flex gap-2">
                  {(['PHP', 'USD'] as const).map((curr) => (
                    <button
                      key={curr}
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, currency: curr }))}
                      className={cn(
                        "px-6 py-2 rounded-xl font-bold text-xs transition-all",
                        formData.currency === curr 
                          ? "bg-white text-slate-900 shadow-lg" 
                          : "bg-slate-800 text-slate-400 hover:bg-slate-700"
                      )}
                    >
                      {curr}
                    </button>
                  ))}
                </div>
              </div>

              {/* Section 1: Basic Info */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Account Holder</label>
                  <input 
                    name="accountHolder"
                    value={formData.accountHolder || ''}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Customer Name</label>
                  <input 
                    name="customerName"
                    value={formData.customerName || ''}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Sales Reference #</label>
                  <input 
                    name="salesReferenceNo"
                    value={formData.salesReferenceNo || ''}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none"
                  />
                </div>
              </div>

              {/* Section 2: Document Info */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Invoice No.</label>
                  <input 
                    name="invoiceNo"
                    value={formData.invoiceNo || ''}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">AR No.</label>
                  <input 
                    name="arNo"
                    value={formData.arNo || ''}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Billing Statement No.</label>
                  <input 
                    name="billingStatementNo"
                    value={formData.billingStatementNo || ''}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">House Bill of Lading</label>
                  <input 
                    name="houseBillOfLading"
                    value={formData.houseBillOfLading || ''}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none"
                  />
                </div>
              </div>

              {/* Section 3: Dates & Terms */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6 bg-indigo-50/50 rounded-2xl border border-indigo-100">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-indigo-400 uppercase tracking-wider">Invoice Date Received</label>
                  <input 
                    type="date"
                    name="invoiceDateReceived"
                    value={formData.invoiceDateReceived || ''}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2.5 bg-white border border-indigo-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-indigo-400 uppercase tracking-wider">Payment Terms (Days)</label>
                  <input 
                    type="number"
                    name="paymentTerms"
                    value={formData.paymentTerms === 0 ? '' : formData.paymentTerms}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2.5 bg-white border border-indigo-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-indigo-400 uppercase tracking-wider">Due Date (Auto)</label>
                  <input 
                    type="date"
                    name="dueDate"
                    value={formData.dueDate || ''}
                    readOnly
                    className="w-full px-4 py-2.5 bg-slate-100 border border-indigo-100 rounded-xl text-slate-500 cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Section 4: Financials */}
              <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Vatable Amount</label>
                  <input 
                    type="number"
                    name="vatableAmount"
                    value={formData.vatableAmount === 0 ? '' : formData.vatableAmount}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">VAT Amount</label>
                  <input 
                    type="number"
                    name="vatAmount"
                    value={formData.vatAmount === 0 ? '' : formData.vatAmount}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Non-Vatable</label>
                  <input 
                    type="number"
                    name="nonVatableAmount"
                    value={formData.nonVatableAmount === 0 ? '' : formData.nonVatableAmount}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Invoice Amount</label>
                  <input 
                    type="number"
                    name="invoiceAmount"
                    value={formData.invoiceAmount === 0 ? '' : formData.invoiceAmount}
                    readOnly
                    className="w-full px-4 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-slate-500"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-emerald-600 uppercase tracking-wider">Balance Due</label>
                  <input 
                    type="number"
                    name="balanceDue"
                    value={formData.balanceDue === 0 ? '' : formData.balanceDue}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2.5 bg-emerald-50 border border-emerald-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 outline-none font-bold text-emerald-700"
                  />
                </div>
              </div>

              {/* Section 5: Status & Image */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Manual Status Override</label>
                    <select 
                      name="paymentStatus"
                      value={formData.paymentStatus || ''}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none"
                    >
                      <option value="">Auto-calculate</option>
                      <option value="Pending">Pending</option>
                      <option value="Paid">Paid</option>
                      <option value="Partially Paid">Partially Paid</option>
                      <option value="Overdue">Overdue</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-2">Transaction Slip Preview</p>
                    {formData.transactionSlipImage ? (
                      <div className="relative group aspect-video rounded-xl overflow-hidden border border-slate-200">
                        <img src={formData.transactionSlipImage} alt="Slip" className="w-full h-full object-cover" />
                        <button 
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, transactionSlipImage: undefined }))}
                          className="absolute top-2 right-2 p-1.5 bg-rose-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <div className="aspect-video rounded-xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400">
                        <ImageIcon size={32} className="mb-2 opacity-20" />
                        <span className="text-xs">No image uploaded</span>
                      </div>
                    )}
                  </div>
                </div>
                
                <div className="flex flex-col justify-center items-center p-8 border-2 border-dashed border-slate-200 rounded-3xl hover:border-indigo-400 hover:bg-indigo-50/30 transition-all cursor-pointer group">
                  <input 
                    type="file" 
                    accept="image/*" 
                    onChange={handleImageUpload} 
                    className="hidden" 
                    id="slip-upload"
                  />
                  <label htmlFor="slip-upload" className="flex flex-col items-center cursor-pointer">
                    <div className="w-16 h-16 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <Upload size={28} />
                    </div>
                    <span className="font-bold text-slate-900">Upload Transaction Slip</span>
                    <span className="text-xs text-slate-500 mt-1">PNG, JPG or WEBP up to 5MB</span>
                  </label>
                </div>
              </div>

              <div className="pt-6 flex justify-end gap-4">
                <button 
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-8 py-3 bg-white border border-slate-200 rounded-2xl text-slate-600 font-bold hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="px-12 py-3 bg-slate-900 text-white rounded-2xl font-bold hover:bg-slate-800 transition-colors shadow-lg shadow-slate-900/20"
                >
                  {editingRecord ? 'Update Record' : 'Save Record'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
        )}
      </AnimatePresence>

      {/* Payment Modal */}
      <AnimatePresence>
        {isPaymentModalOpen && selectedRecordForPayment && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-indigo-50/50">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Payment Plan</h2>
                <p className="text-xs text-slate-500">Invoice: {selectedRecordForPayment.invoiceNo} | Balance: {formatCurrency(selectedRecordForPayment.balanceDue, selectedRecordForPayment.currency)}</p>
              </div>
              <button onClick={() => setIsPaymentModalOpen(false)} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                <X size={20} />
              </button>
            </div>
            
            <div className="p-8 space-y-8">
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Payment History</h3>
                <div className="max-h-40 overflow-y-auto border border-slate-100 rounded-xl">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 sticky top-0">
                      <tr>
                        <th className="px-4 py-2 text-left">Date</th>
                        <th className="px-4 py-2 text-left">Ref #</th>
                        <th className="px-4 py-2 text-right">Amount</th>
                        <th className="px-4 py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {selectedRecordForPayment.payments?.map(p => (
                        <tr key={p.id}>
                          <td className="px-4 py-2">{p.date}</td>
                          <td className="px-4 py-2">{p.referenceNo}</td>
                          <td className="px-4 py-2 text-right font-bold">{formatCurrency(p.amount, selectedRecordForPayment.currency)}</td>
                          <td className="px-4 py-2 text-right">
                            <button 
                              onClick={() => setPaymentToDelete(p.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-all"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {(!selectedRecordForPayment.payments || selectedRecordForPayment.payments.length === 0) && (
                        <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400">No payments recorded</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <form onSubmit={handleAddPayment} className="space-y-6 pt-6 border-t border-slate-100">
                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Add New Payment</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Date</label>
                    <input 
                      type="date" 
                      value={paymentForm.date} 
                      onChange={e => setPaymentForm({...paymentForm, date: e.target.value})}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Reference #</label>
                    <input 
                      type="text" 
                      value={paymentForm.referenceNo} 
                      onChange={e => setPaymentForm({...paymentForm, referenceNo: e.target.value})}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Amount</label>
                    <input 
                      type="number" 
                      value={paymentForm.amount === 0 ? '' : paymentForm.amount} 
                      onChange={e => setPaymentForm({...paymentForm, amount: Number(e.target.value)})}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-emerald-600"
                      required
                      max={selectedRecordForPayment.balanceDue}
                    />
                  </div>
                </div>
                <button 
                  type="submit"
                  className="w-full py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-600/20"
                >
                  Confirm Payment
                </button>
              </form>
            </div>
          </motion.div>
        </motion.div>
        )}
      </AnimatePresence>

      {/* Image Preview Modal */}
      <AnimatePresence>
        {previewImage && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center p-8 bg-slate-900/90 backdrop-blur-md"
          >
            <button 
              onClick={() => setPreviewImage(null)}
              className="absolute top-8 right-8 p-3 bg-white/10 text-white hover:bg-white/20 rounded-full transition-colors z-10"
            >
              <X size={24} />
            </button>
            <motion.div 
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="relative max-w-5xl w-full h-full flex items-center justify-center"
            >
              <img src={previewImage} alt="Transaction Slip" className="max-w-full max-h-full object-contain rounded-xl shadow-2xl" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Record Confirmation Modal */}
      <AnimatePresence>
        {recordToDelete && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden p-6"
            >
              <h2 className="text-xl font-black text-slate-900 mb-2">Delete Record</h2>
              <p className="text-slate-500 mb-6">Are you sure you want to delete this record? This action cannot be undone.</p>
              <div className="flex justify-end gap-3">
                <button 
                  onClick={() => setRecordToDelete(null)}
                  className="px-6 py-3 text-sm font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleDelete}
                  className="px-6 py-3 text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-all shadow-lg shadow-rose-600/20"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Payment Confirmation Modal */}
      <AnimatePresence>
        {paymentToDelete && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden p-6"
            >
              <h2 className="text-xl font-black text-slate-900 mb-2">Remove Payment</h2>
              <p className="text-slate-500 mb-6">Are you sure you want to remove this payment? This action cannot be undone.</p>
              <div className="flex justify-end gap-3">
                <button 
                  onClick={() => setPaymentToDelete(null)}
                  className="px-6 py-3 text-sm font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleRemovePayment}
                  className="px-6 py-3 text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-all shadow-lg shadow-rose-600/20"
                >
                  Remove
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
