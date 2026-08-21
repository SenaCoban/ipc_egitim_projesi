import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Tailwind CSS sınıflarını güvenli şekilde birleştiren yardımcı fonksiyon.
 * clsx ile koşullu sınıf oluşturma, twMerge ile çakışma çözümleme sağlar.
 *
 * @example
 *   cn('px-4 py-2', isActive && 'bg-primary', className)
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
