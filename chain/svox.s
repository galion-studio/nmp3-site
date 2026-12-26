# Read one SVOX file from stdin. Print "x y z" and the eight hex digits of the float.
#   gcc -nostdlib -static -o /tmp/svox-read chain/svox.s
.global _start
.bss
.set CAP, 65536
buf: .skip CAP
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
    cmp $12, %r12
    jb .bad
    cmpl $0x584F5653, buf(%rip)
    jne .bad
    cmpb $1, buf+4(%rip)
    jne .bad
    mov buf+8(%rip), %r13d
    cmp $4096, %r13d
    ja .bad
    mov %r13d, %eax
    imul $16, %eax, %eax
    add $12, %eax
    cmp %r12d, %eax
    jne .bad
    lea buf(%rip), %r15
    xor %r14d, %r14d
    test %r13d, %r13d
    jz .ok
.cell:
    mov %r14d, %eax
    imul $16, %eax, %eax
    add $12, %eax
    mov (%r15, %rax, 1), %edi
    call print_i32
    call space
    mov 4(%r15, %rax, 1), %edi
    call print_i32
    call space
    mov 8(%r15, %rax, 1), %edi
    call print_i32
    call space
    mov 12(%r15, %rax, 1), %edi
    call print_hex32
    call nl
    inc %r14d
    cmp %r13d, %r14d
    jb .cell
.ok:
    mov $60, %rax
    xor %rdi, %rdi
    syscall
.bad:
    mov $1, %rax
    mov $2, %rdi
    lea badmsg(%rip), %rsi
    mov $badlen, %rdx
    syscall
    mov $60, %rax
    mov $1, %rdi
    syscall

print_i32:
    push %rax
    push %rbx
    push %rcx
    push %rdx
    push %rsi
    push %rdi
    cmp $0x80000000, %edi
    jne .not_min
    lea minint(%rip), %rsi
    mov $minlen, %rdx
    call write_raw
    jmp .printed
.not_min:
    test %edi, %edi
    jns .positive
    neg %edi
    lea minus(%rip), %rsi
    mov $1, %rdx
    call write_raw
.positive:
    lea scratch+16(%rip), %rbx
    mov %edi, %eax
    mov $10, %ecx
.digits:
    xor %edx, %edx
    div %ecx
    add $'0', %dl
    dec %rbx
    mov %dl, (%rbx)
    test %eax, %eax
    jnz .digits
    lea scratch+16(%rip), %rdx
    sub %rbx, %rdx
    mov %rbx, %rsi
    call write_raw
.printed:
    pop %rdi
    pop %rsi
    pop %rdx
    pop %rcx
    pop %rbx
    pop %rax
    ret

print_hex32:
    push %rax
    push %rbx
    push %rcx
    push %rdx
    push %rsi
    push %rdi
    mov %edi, %ebx
    mov $8, %ecx
.nibble:
    mov %ebx, %eax
    shr $28, %eax
    and $15, %eax
    cmp $10, %al
    jb .digit
    add $('a' - 10), %al
    jmp .store
.digit:
    add $'0', %al
.store:
    lea hexout(%rip), %rdx
    mov $8, %esi
    sub %ecx, %esi
    mov %al, (%rdx, %rsi, 1)
    shl $4, %ebx
    dec %ecx
    jnz .nibble
    lea hexout(%rip), %rsi
    mov $8, %rdx
    call write_raw
    pop %rdi
    pop %rsi
    pop %rdx
    pop %rcx
    pop %rbx
    pop %rax
    ret

space:
    push %rax
    push %rcx
    push %rdx
    push %rsi
    push %rdi
    lea gap(%rip), %rsi
    mov $1, %rdx
    call write_raw
    pop %rdi
    pop %rsi
    pop %rdx
    pop %rcx
    pop %rax
    ret

nl:
    push %rax
    push %rcx
    push %rdx
    push %rsi
    push %rdi
    lea newline(%rip), %rsi
    mov $1, %rdx
    call write_raw
    pop %rdi
    pop %rsi
    pop %rdx
    pop %rcx
    pop %rax
    ret

write_raw:
    push %rdi
    push %rcx
    push %r11
    mov $1, %rax
    mov $1, %rdi
    syscall
    pop %r11
    pop %rcx
    pop %rdi
    ret

minus:
    .ascii "-"
gap:
    .ascii " "
newline:
    .ascii "\n"
minint:
    .ascii "-2147483648"
.equ minlen, . - minint
badmsg:
    .ascii "not an SVOX file\n"
.equ badlen, . - badmsg
.bss
scratch: .skip 16
hexout: .skip 8
