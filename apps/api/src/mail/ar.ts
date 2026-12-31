import type { Words } from './words.js'

/** Arabic counts in its own way: a day, two days, 3 to 10 of one form, 11 to 99 of another, and from 100 on again. */
const days = (count: number): string => {
  const forms: Partial<Record<Intl.LDMLPluralRule, string>> = {
    one: 'يوم واحد',
    two: 'يومين',
    few: `${count} أيام`,
    many: `${count} يومًا`,
  }
  return forms[new Intl.PluralRules('ar').select(count)] ?? `${count} يوم`
}

export const ar: Words = {
  subject: (number) => `طلبك رقم ${number}`,
  thanks: 'شكرًا على طلبك',
  aboutSubject: (number) => `بخصوص طلبك رقم ${number}`,
  about: 'رسالة بخصوص طلبك',
  order: (number) => `الطلب رقم ${number}`,
  received: 'لقد استلمنا طلبك.',
  weCall: 'سنتصل بك هاتفيًا لتأكيده قبل إرسال الطرد.',
  follow: 'تتبّع طلبك',
  followWith: 'ستحتاج هناك إلى رقم الطلب وهذا البريد الإلكتروني.',
  items: 'محتوى الطلب',
  kind: (colour, size) => `${colour}، المقاس ${size}`,
  pieces: 'القطع',
  delivery: 'التوصيل',
  free: 'مجاني',
  total: 'المجموع',
  pay: { cash: (total) => `الدفع نقدًا عند الاستلام: ${total}` },
  address: 'عنوان التوصيل',
  returnDays: (count) => `يمكنك إرجاع القطع خلال ${days(count)} من يوم استلام الطرد.`,
  returnFree: 'الإرجاع مجاني.',
  returnCosts: (fee) => `رسوم الإرجاع: ${fee}`,
  is: (what, value) => `${what}: ${value}`,
  registration: 'رقم السجل التجاري',
  vatNumber: 'المعرّف الجبائي',
  email: 'البريد الإلكتروني',
  phone: 'الهاتف',
}
