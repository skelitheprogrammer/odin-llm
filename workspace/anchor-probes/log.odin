package probes

import "core:log"
import "core:os"
import "core:mem"

main :: proc() {
	con := log.create_console_logger()
	defer log.destroy_console_logger(con)
	context.logger = con

	log.debug("debug msg")
	log.info("info", "msg")
	log.warn("warn")
	log.error("err")
	// log.fatal exits — not called.

	la: log.Log_Allocator
	log.log_allocator_init(&la, .Debug)
	alloc := log.log_allocator(&la)
	ptr, err := mem.alloc(64, 8, alloc)
	if err == nil { defer mem.free(ptr, alloc) }

	f, ferr := os.create("probe_app.log")
	if ferr == nil {
		defer os.close(f)
		fl := log.create_file_logger(f)
		defer log.destroy_file_logger(fl)
		multi := log.create_multi_logger(con, fl)
		defer log.destroy_multi_logger(multi)
		log.log(.Info, "multi target")
		os.remove("probe_app.log")
	}
}