/**
 * ============================================================
 *  Karel IPC Eğitim Portalı — Tipli Redux Hook'ları
 *  Component'lerde ham useDispatch/useSelector yerine
 *  bu tipli hook'lar kullanılmalıdır.
 *  Bu sayede her kullanımda tip belirtmeye gerek kalmaz.
 * ============================================================
 */

import { useDispatch, useSelector } from 'react-redux';
import type { RootState, AppDispatch } from '@/store';

/**
 * Tipli dispatch hook'u.
 * Thunk action'lar dahil tüm dispatch türlerini destekler.
 *
 * @example
 *   const dispatch = useAppDispatch();
 *   dispatch(fetchPersonel()); // Thunk desteği otomatik
 */
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();

/**
 * Tipli selector hook'u.
 * State ağacı otomatik olarak RootState tipinde çözümlenir.
 *
 * @example
 *   const personelList = useAppSelector((state) => state.personel.list);
 *   // 'state' parametresi otomatik olarak RootState tipindedir
 */
export const useAppSelector = useSelector.withTypes<RootState>();
