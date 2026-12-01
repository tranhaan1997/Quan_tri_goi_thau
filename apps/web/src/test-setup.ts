/**
 * Môi trường jsdom cho test giao diện antd: `matchMedia` (Grid/Descriptions/Table dùng điểm ngắt) tính theo
 * `window.innerWidth` (jsdom mặc định 1024px → bảng hiển thị dạng bảng như máy tính), và bỏ qua
 * `getComputedStyle(el, '::pseudo')` mà jsdom chưa hỗ trợ; `ResizeObserver` rỗng (trình duyệt thật có sẵn).
 */
if (typeof window !== 'undefined') {
  const evaluate = (query: string) => {
    const w = window.innerWidth;
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+(?:\.\d+)?)px/.exec(query);
    return (!min || w >= Number(min[1])) && (!max || w <= Number(max[1]));
  };
  window.matchMedia ??= ((query: string) => ({
    matches: evaluate(query),
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  window.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  const original = window.getComputedStyle.bind(window);
  window.getComputedStyle = ((el: Element, pseudo?: string | null) => original(el, pseudo ? undefined : pseudo)) as typeof window.getComputedStyle;
}
