# Layer 1. Linux x86-64. Assembled and run by the test, not described from memory.
#   gcc -nostdlib -static -o /tmp/layer1 chain/layer1.s && /tmp/layer1
.global _start
.text
_start:
    mov $1, %rax
    mov $1, %rdi
    lea msg(%rip), %rsi
    mov $msglen, %rdx
    syscall
    mov $60, %rax
    xor %rdi, %rdi
    syscall
msg:
    .ascii "hello world\n"
.equ msglen, . - msg
