'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { 
  Search, 
  Plus, 
  Edit2, 
  Trash2, 
  X, 
  Upload, 
  Image as ImageIcon,
  Filter,
  AlertCircle,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import { 
  cn, 
  formatCurrency, 
  calculateDaysOverdue, 
  getAgingRemarks, 
  deriveStatus,
  convertImageToWebP
} from '@/lib/utils';

export interface APRecord {
  id: string;
  currency: 'PHP' | 'USD';
  supplierName: string;
  referenceNo: string;
  description: string;
  amount: number;
  dueDate: string;
  status: string;
  daysOverdue: number;
  agingRemarks: string;
  paymentProofImage?: string;
}

interface APModuleProps {
  records: APRecord[];
  onUpdate: (records: APRecord[]) => void;
}

import { useToast } from '@/context/toast-context';
import { saveAPRecord, deleteAPRecord } from '@/lib/db';

export default function APModule({ records, onUpdate }: APModuleProps) {
  const { showToast, updateToast, removeToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<APRecord | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [recordToDelete, setRecordToDelete] = useState<string | null>(null);

  const [formData, setFormData] = useState<Partial<APRecord>>({
    currency: 'PHP',
    supplierName: '',
    referenceNo: '',
    description: '',
    amount: 0,
    dueDate: format(new Date(), 'yyyy-MM-dd'),
    status: 'Pending',
  });

  const filteredRecords = useMemo(() => {
    return records.filter(r => 
      r.supplierName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.referenceNo.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [records, searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const totalPages = Math.ceil(filteredRecords.length / itemsPerPage);
  const paginatedRecords = filteredRecords.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const webpDataUrl = await convertImageToWebP(file);
        setFormData(prev => ({ ...prev, paymentProofImage: webpDataUrl }));
      } catch (error) {
        console.error('Image conversion error:', error);
        showToast('Failed to process image', 'error');
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const dueDate = formData.dueDate || format(new Date(), 'yyyy-MM-dd');
    const daysOverdue = calculateDaysOverdue(dueDate);
    const agingRemarks = getAgingRemarks(daysOverdue);
    
    // For AP, we use a simpler status logic or manual
    const status = formData.status || (daysOverdue > 0 ? 'Overdue' : 'Pending');

    const newRecord: APRecord = {
      ...(formData as APRecord),
      currency: formData.currency || 'PHP',
      id: editingRecord?.id || '',
      daysOverdue,
      agingRemarks,
      status,
    };

    const toastId = showToast('Saving payable...', 'loading');
    try {
      const savedRecord = await saveAPRecord(newRecord);

      if (editingRecord) {
        onUpdate(records.map(r => r.id === editingRecord.id ? savedRecord : r));
        updateToast(toastId, 'Payable updated successfully', 'success');
      } else {
        onUpdate([savedRecord, ...records]);
        updateToast(toastId, 'New payable added successfully', 'success');
      }

      setIsModalOpen(false);
      setEditingRecord(null);
      setFormData({
        currency: 'PHP',
        supplierName: '',
        referenceNo: '',
        description: '',
        amount: 0,
        dueDate: format(new Date(), 'yyyy-MM-dd'),
        status: 'Pending',
      });
    } catch (error: any) {
      console.error('Save error:', error);
      updateToast(toastId, error.message || 'Failed to save payable', 'error');
    }
  };

  const handleDelete = async () => {
    if (!recordToDelete) return;
    const toastId = showToast('Deleting payable...', 'loading');
    try {
      await deleteAPRecord(recordToDelete);
      onUpdate(records.filter(r => r.id !== recordToDelete));
      updateToast(toastId, 'Payable record deleted', 'warning');
    } catch (error: any) {
      console.error('Delete error:', error);
      updateToast(toastId, error.message || 'Failed to delete payable', 'error');
    } finally {
      setRecordToDelete(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="relative w-full md:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            type="text" 
            placeholder="Search Supplier or Reference..." 
            className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 transition-all"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <button 
          onClick={() => {
            setEditingRecord(null);
            setFormData({
              currency: 'PHP',
              supplierName: '',
              referenceNo: '',
              description: '',
              amount: 0,
              dueDate: format(new Date(), 'yyyy-MM-dd'),
              status: 'Pending',
            });
            setIsModalOpen(true);
          }}
          className="px-4 py-2 bg-rose-600 text-white rounded-xl font-medium hover:bg-rose-700 transition-colors flex items-center gap-2"
        >
          <Plus size={18} />
          Add Payable
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1000px]">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">Supplier / Ref</th>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">Description</th>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">Due Date</th>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">Amount</th>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">Aging</th>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">Status</th>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-400 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedRecords.map((record) => (
                <tr key={record.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex flex-col">
                      <span className="font-bold text-slate-900">{record.supplierName}</span>
                      <span className="text-xs text-slate-500 font-mono">{record.referenceNo}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-600 max-w-xs truncate">{record.description}</td>
                  <td className="px-6 py-4 text-sm text-slate-500">{format(new Date(record.dueDate), 'MMM dd, yyyy')}</td>
                  <td className="px-6 py-4 font-bold text-rose-600">{formatCurrency(record.amount, record.currency)}</td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "text-xs font-bold px-2 py-0.5 rounded-md",
                      record.daysOverdue > 0 ? "bg-rose-100 text-rose-700" : "bg-slate-100 text-slate-600"
                    )}>
                      {record.agingRemarks}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                      record.status === 'Paid' ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                    )}>
                      {record.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {record.paymentProofImage && (
                        <button onClick={() => setPreviewImage(record.paymentProofImage!)} className="p-2 text-slate-400 hover:text-rose-600"><ImageIcon size={16} /></button>
                      )}
                      <button onClick={() => { setEditingRecord(record); setFormData(record); setIsModalOpen(true); }} className="p-2 text-slate-400 hover:text-amber-600"><Edit2 size={16} /></button>
                      <button onClick={() => setRecordToDelete(record.id)} className="p-2 text-slate-400 hover:text-rose-600"><Trash2 size={16} /></button>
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
              className="bg-white w-full max-w-5xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <h2 className="text-xl font-bold text-slate-900">{editingRecord ? 'Edit Payable' : 'New Payable'}</h2>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                  <X size={20} />
                </button>
              </div>
            <form onSubmit={handleSubmit} className="p-8 overflow-y-auto space-y-8">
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

              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="md:col-span-2 space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Supplier Name</label>
                  <input name="supplierName" value={formData.supplierName || ''} onChange={handleInputChange} required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-rose-500/20 outline-none" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Reference No.</label>
                  <input name="referenceNo" value={formData.referenceNo || ''} onChange={handleInputChange} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-rose-500/20 outline-none" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Status</label>
                  <select name="status" value={formData.status || ''} onChange={handleInputChange} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-rose-500/20 outline-none">
                    <option value="Pending">Pending</option>
                    <option value="Paid">Paid</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="md:col-span-2 space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Description</label>
                  <textarea name="description" value={formData.description || ''} onChange={handleInputChange} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl h-[104px] focus:ring-2 focus:ring-rose-500/20 outline-none resize-none" />
                </div>
                <div className="space-y-6 md:col-span-2">
                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Amount</label>
                      <input type="number" name="amount" value={formData.amount === 0 ? '' : formData.amount} onChange={handleInputChange} required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-rose-500/20 outline-none font-bold text-rose-600" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Due Date</label>
                      <input type="date" name="dueDate" value={formData.dueDate || ''} onChange={handleInputChange} required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-rose-500/20 outline-none" />
                    </div>
                  </div>
                  
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-rose-100 text-rose-600 rounded-xl flex items-center justify-center">
                        <Upload size={20} />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900">Proof of Payment</p>
                        <p className="text-[10px] text-slate-500">Upload receipt or slip</p>
                      </div>
                    </div>
                    <input type="file" id="ap-upload" accept="image/*" onChange={handleImageUpload} className="hidden" />
                    <label htmlFor="ap-upload" className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-600 cursor-pointer hover:bg-slate-50 transition-colors">
                      Choose File
                    </label>
                  </div>
                </div>
              </div>

              {formData.paymentProofImage && (
                <div className="relative group w-full max-w-md mx-auto aspect-video rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 shadow-inner">
                  <img src={formData.paymentProofImage} alt="Proof" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <button 
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, paymentProofImage: undefined }))}
                      className="p-3 bg-rose-500 text-white rounded-full hover:scale-110 transition-transform"
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-6 flex justify-end gap-4 border-t border-slate-100">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-8 py-3 bg-white border border-slate-200 rounded-2xl text-slate-600 font-bold hover:bg-slate-50 transition-colors">Cancel</button>
                <button type="submit" className="px-12 py-3 bg-rose-600 text-white rounded-2xl font-bold hover:bg-rose-700 transition-colors shadow-lg shadow-rose-600/20">
                  {editingRecord ? 'Update Payable' : 'Save Payable'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {previewImage && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center p-8 bg-slate-900/90 backdrop-blur-md" 
            onClick={() => setPreviewImage(null)}
          >
            <motion.div 
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="relative max-w-5xl w-full h-full flex items-center justify-center"
            >
              <img src={previewImage} alt="Proof" className="max-w-full max-h-full object-contain rounded-xl shadow-2xl" />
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
              <h2 className="text-xl font-black text-slate-900 mb-2">Delete Payable</h2>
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
    </div>
  );
}
