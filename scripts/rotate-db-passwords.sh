#!/usr/bin/env bash
# Give service database roles new random passwords (infra/oci-k3s/README.md, "Rotate the
# database passwords"). Runs on the VM, fed over SSH; it prints no password:
#
#   source ~/larper-oci-instance.env
#   ssh -i ~/.ssh/larper_oci ubuntu@$PUBLIC_IP 'bash -s -- reliability' < scripts/rotate-db-passwords.sh
#
# Roles: api relay taste ingest reliability demo-reset backup-check. For each it patches the
# Secret, waits for CloudNativePG to set the password, restarts the service (pods read it
# only at startup), then checks that the old password is refused and the new one works.
# Exits 1 if anything wasn't confirmed; running it again for that role is the fix.
set -euo pipefail
k() { ${KUBECTL:-sudo k3s kubectl} -n larper "$@"; }
declare -A DEPLOY=([api]=api [relay]=outbox-relay [taste]=taste-worker [ingest]=ingest-worker [reliability]=reliability-worker)
declare -A OLD
bad=0
fail() { echo "$*"; bad=1; }
login() { # role password -> psql's answer, never the password
  printf '%s\n' "$2" | k exec -i "$PRIMARY" -c postgres -- sh -c \
    'read -r PGPASSWORD; export PGPASSWORD; psql -h pg-rw -U "$1" -d larper -XAtqc "SELECT 1" 2>&1' _ "larper_${1//-/_}" || true
}
main() {
  local role name rv i restart=()
  (( $# )) || { echo "name at least one role" >&2; exit 2; }
  for role in "$@"; do
    [[ $role =~ ^(api|relay|taste|ingest|reliability|demo-reset|backup-check)$ ]] || { echo "unknown role $role" >&2; exit 2; }
  done
  PRIMARY=$(k get pods -l cnpg.io/cluster=pg,cnpg.io/instanceRole=primary -o name </dev/null)
  [[ $PRIMARY == pod/* ]] || { echo "no primary" >&2; exit 1; }
  for role in "$@"; do
    OLD[$role]=$(k get secret "pg-$role" -o 'jsonpath={.data.password}' </dev/null | base64 -d)
    # hex: the password goes into a connection URL
    printf '{"data":{"password":"%s"}}' "$(openssl rand -hex 32 | tr -d '\n' | base64 -w0)" \
      | k patch secret "pg-$role" --type merge --patch-file /dev/stdin
    [[ -n ${DEPLOY[$role]:-} ]] && restart+=("deploy/${DEPLOY[$role]}")
  done
  # CloudNativePG sets the new password in Postgres, then records the Secret's version.
  for role in "$@"; do
    name=larper_${role//-/_}
    rv=$(k get secret "pg-$role" -o 'jsonpath={.metadata.resourceVersion}' </dev/null)
    for ((i = 0; i < 120; i++)); do
      [[ $(k get cluster pg -o "jsonpath={.status.managedRolesStatus.passwordStatus.$name.resourceVersion}" </dev/null) == "$rv" ]] && break
      sleep 1
    done
    (( i < 120 )) && echo "$name: new password set (${i}s)" || fail "$name: NOT CONFIRMED after 120s"
  done
  # Pods read the password only when they start.
  if (( ${#restart[@]} )); then
    k rollout restart "${restart[@]}" </dev/null
    for i in "${restart[@]}"; do k rollout status "$i" --timeout=180s </dev/null || fail "$i: NOT READY"; done
  fi
  for role in "$@"; do
    case $(login "$role" "${OLD[$role]}") in
      *"password authentication failed"*) echo "$role: old password refused" ;;
      *) fail "$role: OLD PASSWORD NOT REFUSED (or unclear)" ;;
    esac
    case $(login "$role" "$(k get secret "pg-$role" -o 'jsonpath={.data.password}' </dev/null | base64 -d)") in
      1 | *"too many connections"*) echo "$role: new password works" ;;
      *) fail "$role: NEW PASSWORD LOGIN FAILED" ;;
    esac
  done
  return "$bad"
}
main "$@"
