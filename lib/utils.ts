import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { addDays, differenceInDays, startOfDay } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency: string = 'PHP'): string {
  return new Intl.NumberFormat(currency === 'PHP' ? 'en-PH' : 'en-US', {
    style: 'currency',
    currency: currency,
  }).format(amount);
}

export function calculateDueDate(invoiceDate: string | Date, terms: number): Date {
  return addDays(new Date(invoiceDate), terms);
}

export function calculateDaysOverdue(dueDate: string | Date): number {
  const today = startOfDay(new Date());
  const due = startOfDay(new Date(dueDate));
  const diff = differenceInDays(today, due);
  return diff > 0 ? diff : 0;
}

export function getAgingRemarks(daysOverdue: number): string {
  if (daysOverdue <= 0) return 'Current';
  if (daysOverdue <= 30) return '1-30 Days';
  if (daysOverdue <= 60) return '31-60 Days';
  if (daysOverdue <= 90) return '61-90 Days';
  return '90+ Days';
}

export function deriveStatus(balanceDue: number, invoiceAmount: number, dueDate: string | Date, manualStatus?: string): string {
  if (manualStatus === 'Cancelled') return 'Cancelled';
  if (balanceDue <= 0) return 'Paid';
  
  const today = startOfDay(new Date());
  const due = startOfDay(new Date(dueDate));
  
  if (balanceDue < invoiceAmount) return 'Partially Paid';
  if (today > due) return 'Overdue';
  
  return 'Pending';
}

export async function convertImageToWebP(file: File, quality: number = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Failed to get canvas context'));
          return;
        }
        ctx.drawImage(img, 0, 0);
        const webpDataUrl = canvas.toDataURL('image/webp', quality);
        resolve(webpDataUrl);
      };
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}
