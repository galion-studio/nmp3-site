# Store one weight map onto another, 16 voxel bytes at a time.
# The cube is contiguous: index = x + y*256 + z*65536.
# 16,777,216 is divisible by 16, so a full 256 cube needs no tail.
# A sphere inside that cube is not contiguous, so this loop does not apply to it.
#   gcc -nostdlib -static -o /tmp/lattice chain/lattice.s
.global _start
.bss
.align 16
out: .skip 36
hexchar: .skip 1
.text
_start:
    lea map_a(%rip), %rsi
    lea map_b(%rip), %rdx
    lea out(%rip), %rdi
    mov $36, %rcx
    call pxor_maps
    lea out(%rip), %r12
    mov $36, %r13
.hex:
    movzbl (%r12), %eax
    mov %eax, %ebx
    shr $4, %eax
    call nibble
    mov %ebx, %eax
    and $15, %eax
    call nibble
    inc %r12
    dec %r13
    jnz .hex
    mov $1, %rax
    mov $1, %rdi
    lea nl(%rip), %rsi
    mov $1, %rdx
    syscall
    mov $60, %rax
    xor %rdi, %rdi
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

nibble:
    cmp $10, %al
    jb .digit
    add $('a' - 10), %al
    jmp .emit
.digit:
    add $'0', %al
.emit:
    mov %al, hexchar(%rip)
    mov $1, %rax
    mov $1, %rdi
    lea hexchar(%rip), %rsi
    mov $1, %rdx
    syscall
    ret

.data
map_a:
    .byte 0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15
    .byte 16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31
    .byte 32,33,34,35
map_b:
    .fill 36, 1, 0xA5
nl:
    .ascii "\n"
