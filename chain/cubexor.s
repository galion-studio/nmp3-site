# XOR a 16,777,216-byte weight map with the byte 0xA5, 16 bytes at a time.
# Same loop as pxor_maps in lattice.s. The cube length divides by 16, so the scalar tail is not used.
#   gcc -nostdlib -static -o /tmp/cubexor chain/cubexor.s
#   /tmp/cubexor cube.bin cube.xor
.set SIZE, 16777216
.global _start
.bss
.align 16
map_a: .skip SIZE
map_b: .skip SIZE
outmap: .skip SIZE
.text
_start:
    mov (%rsp), %rax
    cmp $3, %rax
    jne .bad
    mov 24(%rsp), %r15
    mov 16(%rsp), %rdi
    xor %esi, %esi
    xor %edx, %edx
    mov $2, %eax
    syscall
    cmp $0, %rax
    jl .bad
    mov %eax, %r12d
    lea map_a(%rip), %r13
    mov $SIZE, %r14
.read:
    mov $0, %eax
    mov %r12d, %edi
    mov %r13, %rsi
    mov %r14, %rdx
    syscall
    cmp $0, %rax
    jle .bad
    add %rax, %r13
    sub %rax, %r14
    jnz .read
    mov $3, %eax
    mov %r12d, %edi
    syscall
    lea map_b(%rip), %rdi
    mov $SIZE, %rcx
    mov $0xA5, %al
    cld
    rep stosb
    lea outmap(%rip), %rdi
    lea map_a(%rip), %rsi
    lea map_b(%rip), %rdx
    mov $SIZE, %rcx
    call pxor_maps
    mov %r15, %rdi
    mov $577, %esi
    mov $420, %edx
    mov $2, %eax
    syscall
    cmp $0, %rax
    jl .bad
    mov %eax, %r12d
    lea outmap(%rip), %r13
    mov $SIZE, %r14
.write:
    mov $1, %eax
    mov %r12d, %edi
    mov %r13, %rsi
    mov %r14, %rdx
    syscall
    cmp $0, %rax
    jle .bad
    add %rax, %r13
    sub %rax, %r14
    jnz .write
    mov $3, %eax
    mov %r12d, %edi
    syscall
    mov $60, %eax
    xor %edi, %edi
    syscall
.bad:
    mov $60, %eax
    mov $1, %edi
    syscall

# rdi = destination, rsi = map A, rdx = map B, rcx = byte count
pxor_maps:
    cmp $16, %rcx
    jb .scalar
    movdqu (%rsi), %xmm0
    movdqu (%rdx), %xmm1
    pxor %xmm1, %xmm0
    movdqu %xmm0, (%rdi)
    add $16, %rsi
    add $16, %rdx
    add $16, %rdi
    sub $16, %rcx
    jmp pxor_maps
.scalar:
    test %rcx, %rcx
    jz .ret
    mov (%rsi), %al
    xorb (%rdx), %al
    mov %al, (%rdi)
    inc %rsi
    inc %rdx
    inc %rdi
    dec %rcx
    jmp .scalar
.ret:
    ret
