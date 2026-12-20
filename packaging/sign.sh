#!/usr/bin/env bash
set -euo pipefail
file=${1:?PE file required}
case "${SIGN_MODE:?Select test or publisher}" in
  test)
    args=(-certs "$SIGN_DIR/test.pem" -key "$SIGN_DIR/key.pem")
    verify=(-CAfile "$SIGN_DIR/test.pem")
    ;;
  publisher)
    : "${SIGN_PFX:?Supply protected PFX path}" "${SIGN_PASSWORD_FILE:?Supply password file}" "${SIGN_TSA:?Supply RFC3161 HTTPS URL}"
    [[ "$SIGN_TSA" == https://* ]] || exit 2
    args=(-pkcs12 "$SIGN_PFX" -readpass "$SIGN_PASSWORD_FILE" -ts "$SIGN_TSA")
    verify=()
    ;;
  *) exit 2 ;;
esac
osslsigncode sign -h sha256 -n 'Omega Cast' "${args[@]}" -in "$file" -out "$file.signed"
osslsigncode verify "${verify[@]}" -in "$file.signed"
mv "$file.signed" "$file"
