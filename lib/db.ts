import { supabase } from './supabase';
import { ARRecord } from '@/components/ar-module';
import { APRecord } from '@/components/ap-module';

// Helper to convert snake_case to camelCase
const toCamel = (obj: any): any => {
  if (Array.isArray(obj)) {
    return obj.map(v => toCamel(v));
  } else if (obj !== null && obj.constructor === Object) {
    return Object.keys(obj).reduce(
      (result, key) => ({
        ...result,
        [key.replace(/([-_][a-z])/ig, ($1) => $1.toUpperCase().replace('-', '').replace('_', ''))]: toCamel(obj[key]),
      }),
      {}
    );
  }
  return obj;
};

// Helper to convert camelCase to snake_case
const toSnake = (obj: any): any => {
  if (Array.isArray(obj)) {
    return obj.map(v => toSnake(v));
  } else if (obj !== null && obj.constructor === Object) {
    return Object.keys(obj).reduce(
      (result, key) => ({
        ...result,
        [key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`)]: toSnake(obj[key]),
      }),
      {}
    );
  }
  return obj;
};

export async function fetchARRecords(): Promise<ARRecord[]> {
  const { data, error } = await supabase.from('ar_records').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  
  return (data || []).map(row => {
    const camelRow = toCamel(row);
    // Ensure payments is an array
    if (typeof camelRow.payments === 'string') {
      try {
        camelRow.payments = JSON.parse(camelRow.payments);
      } catch (e) {
        camelRow.payments = [];
      }
    } else if (!camelRow.payments) {
      camelRow.payments = [];
    }
    return camelRow as ARRecord;
  });
}

export async function saveARRecord(record: ARRecord): Promise<ARRecord> {
  const snakeRecord = toSnake(record);
  
  // If id is not a valid UUID, remove it so Supabase generates one
  if (!snakeRecord.id || snakeRecord.id.length < 36) {
    delete snakeRecord.id;
  }

  const { data, error } = await supabase
    .from('ar_records')
    .upsert(snakeRecord)
    .select()
    .single();

  if (error) throw error;
  
  const camelRow = toCamel(data);
  if (!camelRow.payments) camelRow.payments = [];
  return camelRow as ARRecord;
}

export async function deleteARRecord(id: string): Promise<void> {
  const { error } = await supabase.from('ar_records').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchAPRecords(): Promise<APRecord[]> {
  const { data, error } = await supabase.from('ap_records').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return toCamel(data || []) as APRecord[];
}

export async function saveAPRecord(record: APRecord): Promise<APRecord> {
  const snakeRecord = toSnake(record);
  
  if (!snakeRecord.id || snakeRecord.id.length < 36) {
    delete snakeRecord.id;
  }

  const { data, error } = await supabase
    .from('ap_records')
    .upsert(snakeRecord)
    .select()
    .single();

  if (error) throw error;
  return toCamel(data) as APRecord;
}

export async function deleteAPRecord(id: string): Promise<void> {
  const { error } = await supabase.from('ap_records').delete().eq('id', id);
  if (error) throw error;
}
