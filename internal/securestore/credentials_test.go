package securestore

import (
	"bytes"
	"encoding/base64"
	"errors"
	"fmt"
	"strings"
	"testing"
)

func testKey(t *testing.T, b byte) *Key {
	t.Helper()
	key, err := Parse(base64.StdEncoding.EncodeToString(bytes.Repeat([]byte{b}, 32)))
	if err != nil {
		t.Fatal(err)
	}
	return key
}

func TestCredentialEnvelope(t *testing.T) {
	key, other := testKey(t, 1), testKey(t, 2)
	const aad = "workspace/project/slack"
	secret := strings.Repeat("a", 512)
	stored, err := key.Seal(secret, aad)
	if err != nil || !IsProtected(stored) || strings.Contains(stored, secret) {
		t.Fatal("could not protect credential", err)
	}
	another, err := key.Seal(secret, aad)
	if err != nil || another == stored {
		t.Fatal("nonce was not fresh")
	}
	if got, err := key.Open(stored, aad); err != nil || got != secret {
		t.Fatal("round-trip failed", err)
	}
	for _, tc := range []struct {
		name, value, aad string
		key              *Key
		want             error
	}{
		{"missing key", stored, aad, nil, ErrKeyRequired},
		{"wrong key", stored, aad, other, ErrDecrypt},
		{"wrong workspace", stored, "other/project/slack", key, ErrDecrypt},
		{"wrong project", stored, "workspace/other/slack", key, ErrDecrypt},
		{"wrong provider", stored, "workspace/project/discord", key, ErrDecrypt},
		{"unknown envelope", Prefix + "v2:AAAA", aad, key, ErrDecrypt},
		{"invalid base64", version + "!", aad, key, ErrDecrypt},
		{"truncated", version + "AA", aad, key, ErrDecrypt},
		{"tampered", version + "A" + strings.TrimPrefix(stored, version), aad, key, ErrDecrypt},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if got, err := tc.key.Open(tc.value, tc.aad); got != "" || !errors.Is(err, tc.want) {
				t.Fatal("encrypted value did not fail closed")
			}
		})
	}
	var withoutKey *Key
	for _, k := range []*Key{withoutKey, key} {
		if got, err := k.Open("legacy plaintext", aad); got != "legacy plaintext" || err != nil {
			t.Fatal("legacy compatibility failed")
		}
	}
	if _, err := withoutKey.Seal(secret, aad); !errors.Is(err, ErrKeyRequired) {
		t.Fatal("encryption without a key accepted")
	}
	for _, value := range []string{"", stored} {
		if _, err := key.Seal(value, aad); err == nil {
			t.Fatal("invalid plaintext accepted")
		}
	}
}

func TestKeyParsingAndRedaction(t *testing.T) {
	raw := base64.StdEncoding.EncodeToString(bytes.Repeat([]byte{7}, 32))
	for _, invalid := range []string{"", "not a key", raw + "\n", raw[:len(raw)-1], base64.StdEncoding.EncodeToString(make([]byte, 31))} {
		if key, err := Parse(invalid); key != nil || err == nil {
			t.Fatal("invalid key accepted")
		}
	}
	key, err := Parse(raw)
	if err != nil {
		t.Fatal(err)
	}
	for _, format := range []string{"%v", "%+v", "%#v"} {
		if fmt.Sprintf(format, key) != "[REDACTED]" {
			t.Fatal("key formatting not redacted")
		}
	}
}
