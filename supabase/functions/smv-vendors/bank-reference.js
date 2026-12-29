// This checks format only. Activation still requires a matching bank credit and administrator confirmation.
export function validBankReference(value){
  return typeof value==='string'&&/^[A-Z0-9_-]{6,64}$/.test(value)&&/[1-9A-Z]/.test(value);
}
