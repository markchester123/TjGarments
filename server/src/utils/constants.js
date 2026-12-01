// Production flow. Pieces move left to right: Not started -> Cutting -> ... -> Ready.
export const DEPARTMENTS = ['Cutting', 'Printing', 'Sewing', 'Finishing', 'Ready'];
export const NOT_STARTED = 'Not started';
export const previousDept = (dept) => {
  const i = DEPARTMENTS.indexOf(dept);
  return i > 0 ? DEPARTMENTS[i - 1] : null; // null = "Not started"
};

export const ORDER_CHANNELS = ['Walk-in', 'Email', 'Facebook', 'Call', 'Online'];
export const PAYMENT_TERMS = ['Cash', 'Credit'];
export const PAYMENT_METHODS = ['Cash', 'GCash', 'Bank Transfer', 'Check', 'Other'];
export const CUSTOMER_TYPES = ['Private', 'Government', 'Company', 'School', 'Other'];
export const FINISHED_STATUSES = ['Completed', 'Released', 'Cancelled'];
