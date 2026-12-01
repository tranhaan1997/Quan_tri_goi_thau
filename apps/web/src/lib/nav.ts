/** Nhãn mục điều hướng v8 và nhãn tab trang gói — tách riêng để `App.tsx` không kéo cả trang gói vào gói JS ban đầu. */
import { groups } from '@goithau/shared';

export const NAV = new Map(groups.flatMap(([, entries]) => entries.map(([k, l]) => [k, l] as const)));
export const tabLabel = (tab: string) => (tab === 'summary' ? 'Tổng quan gói' : tab === 'members' ? 'Thành viên' : NAV.get(tab) ?? tab);
