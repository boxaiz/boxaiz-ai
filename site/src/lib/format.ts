// Dates are relative to build time; the site is rebuilt daily by GitHub Actions.
export const NOW = new Date();

const dateFmt = new Intl.DateTimeFormat('ar', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Amman' });
export const formatDate = (iso: string) => dateFmt.format(new Date(iso));

export function relative(iso: string): string {
  const mins = Math.max(1, Math.round((+NOW - +new Date(iso)) / 60000));
  if (mins < 60) return mins <= 2 ? 'منذ دقائق' : `منذ ${mins} دقيقة`;
  const h = Math.round(mins / 60);
  if (h < 24) return h === 1 ? 'منذ ساعة' : h === 2 ? 'منذ ساعتين' : h <= 10 ? `منذ ${h} ساعات` : `منذ ${h} ساعة`;
  const days = Math.round(h / 24);
  if (days === 1) return 'أمس';
  if (days === 2) return 'منذ يومين';
  if (days <= 10) return `منذ ${days} أيام`;
  if (days < 45) return `منذ ${days} يوماً`;
  return formatDate(iso);
}
