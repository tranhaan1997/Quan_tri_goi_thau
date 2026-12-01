import type { ThemeConfig } from 'antd';

/**
 * Theme Ant Design 6 (quyết định T14 — giao diện antd chuẩn). Giữ màu nhận diện xanh ACT (#205bea) làm màu chính;
 * phần còn lại theo mặc định của antd.
 */
export const BRAND_BLUE = '#205bea';
/**
 * Màu thanh điều hướng lấy nguyên văn từ v8 (`dist/style.css`: `--nav`, `.nav-btn`, `.nav-btn:hover`, `.nav-btn.active`,
 * `.nav-title`) — quyết định T16. Dùng cho Sider/Menu `theme="dark"` và ngăn kéo điều hướng trên điện thoại.
 */
export const NAV_COLORS = {
  bg: '#101c32',
  item: '#cdd9ed',
  hoverBg: '#ffffff10',
  selectedBg: '#244aab',
  groupTitle: '#a6b6ce',
} as const;

export const appTheme: ThemeConfig = {
  token: {
    colorPrimary: BRAND_BLUE,
    colorLink: BRAND_BLUE,
    colorInfo: BRAND_BLUE,
    borderRadius: 8,
    fontFamily: 'Inter, "Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif',
    colorBgLayout: '#f4f6fa',
  },
  components: {
    Layout: {
      headerBg: '#ffffff',
      headerHeight: 60,
      headerPadding: '0 24px',
      siderBg: NAV_COLORS.bg,
      lightSiderBg: '#ffffff',
      footerBg: 'transparent',
      footerPadding: '12px 24px 20px',
    },
    Menu: {
      itemBorderRadius: 8,
      activeBarBorderWidth: 0,
      darkItemBg: NAV_COLORS.bg,
      darkSubMenuItemBg: NAV_COLORS.bg,
      darkPopupBg: NAV_COLORS.bg,
      darkItemColor: NAV_COLORS.item,
      darkItemHoverBg: NAV_COLORS.hoverBg,
      darkItemHoverColor: '#ffffff',
      darkItemSelectedBg: NAV_COLORS.selectedBg,
      darkItemSelectedColor: '#ffffff',
      darkGroupTitleColor: NAV_COLORS.groupTitle,
    },
    Table: { headerBg: '#f7f9fc', cellPaddingBlock: 10, cellPaddingInline: 12 },
    Card: { bodyPadding: 20 },
  },
};
