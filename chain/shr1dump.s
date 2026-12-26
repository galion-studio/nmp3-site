# Read one SHR1 shard on stdin. Print index, k, m, shard length, gzip length, raw length.
#   gcc -nostdlib -static -o /tmp/shr1dump chain/shr1dump.s
.global _start
.bss
.set CAP, 256
buf: .skip CAP
scratch: .skip 16
.text
_start:
    xor %r12, %r12
.read_more:
    mov $0, %rax
    xor %rdi, %rdi
    lea buf(%rip), %rsi
    add %r12, %rsi
    mov $CAP, %rdx
    sub %r12, %rdx
    syscall
    cmp $0, %rax
    jle .read_done
    add %rax, %r12
    cmp $CAP, %r12
    jb .read_more
.read_done:
    cmp $86, %r12
    jb .bad
    cmpl $0x31524853, buf(%rip)
    jne .bad
    movzwl buf+4(%rip), %edi
    call print_u32
    call nl
    movzwl buf+6(%rip), %edi
    call print_u32
    call nl
    movzwl buf+8(%rip), %edi
    call print_u32
    call nl
    mov buf+10(%rip), %edi
    call print_u32
    call nl
    mov buf+14(%rip), %edi
    call print_u32
    call nl
    mov buf+18(%rip), %edi
    call print_u32
    call nl
    mov $60, %rax
    xor %rdi, %rdi
    syscall
.bad:
    mov $60, %rax
    mov $1, %rdi
    syscall

print_u32:
    lea scratch+16(%rip), %rbx
    mov %edi, %eax
.digits:
    xor %edx, %edx
    mov $10, %ecx
    div %ecx
    add $'0', %dl
    dec %rbx
    mov %dl, (%rbx)
    test %eax, %eax
    jnz .digits
    lea scratch+16(%rip), %rdx
    sub %rbx, %rdx
    mov $1, %rax
    mov $1, %rdi
    mov %rbx, %rsi
    syscall
    ret

nl:
    mov $1, %rax
    mov $1, %rdi
    lea nlch(%rip), %rsi
    mov $1, %rdx
    syscall
    ret

.data
nlch:
    .ascii "\n"
