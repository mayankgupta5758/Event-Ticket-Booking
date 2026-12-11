export const money = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

export const dateParts = (iso) => {
  const d = new Date(iso);
  return {
    month: d.toLocaleString('en', { month: 'short' }),
    day: d.getDate(),
    time: d.toLocaleString('en', { hour: 'numeric', minute: '2-digit' }),
  };
};

export const hasStarted = (iso) => new Date(iso).getTime() <= Date.now();

// <input type="datetime-local"> wants "YYYY-MM-DDTHH:mm" in local time
export const toLocalInput = (iso) => {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};
