package probes

import "core:fmt"
import "core:mem"
import "core:strings"
import "core:os"

Color :: enum { Red, Green }

main :: proc() {
	fmt.printf("%v %#v %%\n", 1, "x")
	fmt.printfln("%t %b %o %d %i %z %x %X %U\n", true, 5, 5, 5, 5, 5, 255, 255, 1234)
	fmt.printf("%e %E %f %F %g %G %h %H\n", 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5)
	fmt.printf("%s %q\n", "raw", "esc")
	fmt.printf("[n] %[1]d and {1:d}\n", 7)
	fmt.printf("%8d %.2f %+d -%d #x 0%5d\n", 3, 2.5/3.0, 4, 4, 10, 7)

	s := fmt.aprintf("hello %s", "world")
	defer mem.delete_string(s)
	s2 := fmt.aprintfln("nl %d", 1)
	defer mem.delete_string(s2)

	buf := make([dynamic]byte, 0, 64)
	defer delete(buf)
	fmt.bprintf(buf[:], "buffered %v", 1)
	fmt.bprintfln(buf[:], "buffered %v", 2)

	cs := fmt.caprintf("cstring %s", "x")
	defer mem.delete_cstring(cs)

	sb: strings.Builder
	fmt.sbprintf(&sb, "sb %v", 3)
	fmt.sbprintfln(&sb, "sb %v", 4)

	fmt.fprintf(os.stdout, "writer %v\n", 5)
	fmt.fprintfln(os.stdout, "writer %v\n", 6)
}